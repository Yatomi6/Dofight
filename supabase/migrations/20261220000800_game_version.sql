begin;

-- 1. Version du jeu obligatoire pour chaque combat.
alter table public.fights add column if not exists game_version text;

update public.fights
set game_version = '3.8'
where game_version is null or btrim(game_version) = '';

alter table public.fights alter column game_version set not null;
alter table public.fights drop constraint if exists fights_game_version_check;
alter table public.fights add constraint fights_game_version_check
  check (char_length(btrim(game_version)) between 1 and 30);

grant select (game_version) on public.fights to anon, authenticated;

comment on column public.fights.game_version is 'Version du jeu DOFUS dans laquelle le combat a été réalisé.';

-- 2. Validation et RPC de publication/modification avec version du jeu.
drop function if exists public.update_fight(text, text, integer, integer, text, text, jsonb, text[]);
drop function if exists public.create_fight(text, integer, integer, text, text, jsonb, text[]);
drop function if exists public.assert_fight_payload(text, integer, integer, text, text, jsonb, text[]);

create function public.assert_fight_payload(
  p_encounter_id text,
  p_turns integer,
  p_duration_seconds integer,
  p_video_url text,
  p_description text,
  p_game_version text,
  p_participants jsonb,
  p_achievement_ids text[]
)
returns void
language plpgsql
security definer
set search_path = 'public'
as $$
declare
  v_kind text;
begin
  if p_turns is null or p_turns < 1 or p_turns > 1000 then raise exception 'INVALID_TURNS'; end if;
  if p_duration_seconds is null or p_duration_seconds < 1 or p_duration_seconds > 86400 then raise exception 'INVALID_DURATION'; end if;
  if p_description is null or char_length(btrim(p_description)) < 1 or char_length(p_description) > 10000 then raise exception 'INVALID_DESCRIPTION'; end if;
  if p_video_url is null or char_length(p_video_url) > 500 or p_video_url !~* '^https?://' then raise exception 'INVALID_VIDEO'; end if;
  if p_game_version is null
     or char_length(btrim(p_game_version)) < 1
     or char_length(btrim(p_game_version)) > 30 then
    raise exception 'INVALID_GAME_VERSION';
  end if;
  select kind into v_kind from public.encounters where id = p_encounter_id;
  if not found or v_kind <> 'Donjon' then raise exception 'INVALID_ENCOUNTER'; end if;
  if p_participants is null or jsonb_typeof(p_participants) <> 'array'
     or jsonb_array_length(p_participants) < 1 or jsonb_array_length(p_participants) > 8 then
    raise exception 'INVALID_TEAM';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_participants) as entry
    where jsonb_typeof(entry) <> 'object'
      or entry->>'class_id' is null
      or not exists (select 1 from public.classes c where c.id = entry->>'class_id')
      or entry->>'level' is null or entry->>'level' !~ '^[0-9]{1,3}$'
      or (entry->>'level')::integer < 1 or (entry->>'level')::integer > 200
      or char_length(coalesce(entry->>'stuff', '')) > 2000
  ) then
    raise exception 'INVALID_TEAM';
  end if;
  if p_achievement_ids is not null and exists (
    select 1 from unnest(p_achievement_ids) as wanted
    where not exists (
      select 1 from public.achievements a where a.id = wanted and a.encounter_id = p_encounter_id
    )
  ) then
    raise exception 'INVALID_ACHIEVEMENT';
  end if;
end;
$$;

create function public.create_fight(
  p_encounter_id text,
  p_turns integer,
  p_duration_seconds integer,
  p_video_url text,
  p_description text,
  p_game_version text,
  p_participants jsonb,
  p_achievement_ids text[] default '{}'
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_id text := gen_random_uuid()::text;
  v_pseudo text;
  v_entry jsonb;
  v_position integer := 0;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if public.is_banned(v_uid) then raise exception 'BANNED'; end if;
  select display_name into v_pseudo from public.profiles where id = v_uid;
  if v_pseudo is null or char_length(btrim(v_pseudo)) < 2 then raise exception 'PROFILE_REQUIRED'; end if;
  perform public.assert_fight_payload(p_encounter_id, p_turns, p_duration_seconds, p_video_url, p_description, p_game_version, p_participants, p_achievement_ids);
  if not public.is_admin(v_uid) then
    if exists (select 1 from public.fights where author_id = v_uid and created_at > now() - interval '60 seconds') then
      raise exception 'RATE_COOLDOWN';
    end if;
    if (select count(*) from public.fights where author_id = v_uid and created_at > now() - interval '24 hours') >= 5 then
      raise exception 'RATE_DAILY';
    end if;
    if (select count(*) from public.fights where author_id = v_uid) >= 100 then
      raise exception 'RATE_TOTAL';
    end if;
  end if;
  insert into public.fights (id, encounter_id, author_id, turns, duration_seconds, video_url, description, game_version, published)
  values (v_id, p_encounter_id, v_uid, p_turns, p_duration_seconds, p_video_url, btrim(p_description), btrim(p_game_version), true);
  for v_entry in select value from jsonb_array_elements(p_participants) loop
    v_position := v_position + 1;
    insert into public.fight_participants (fight_id, position, class_id, level, stuff)
    values (v_id, v_position, v_entry->>'class_id', (v_entry->>'level')::smallint, nullif(btrim(coalesce(v_entry->>'stuff', '')), ''));
  end loop;
  if p_achievement_ids is not null then
    insert into public.fight_achievements (fight_id, achievement_id, encounter_id)
    select distinct v_id, wanted, p_encounter_id from unnest(p_achievement_ids) as wanted;
  end if;
  return v_id;
end;
$$;

create function public.update_fight(
  p_fight_id text,
  p_encounter_id text,
  p_turns integer,
  p_duration_seconds integer,
  p_video_url text,
  p_description text,
  p_game_version text,
  p_participants jsonb,
  p_achievement_ids text[] default '{}'
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_old record;
  v_pseudo text;
  v_entry jsonb;
  v_position integer := 0;
  v_old_participants jsonb;
  v_new_participants jsonb;
  v_old_achievements text[];
  v_new_achievements text[];
  v_changes text[] := '{}';
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if public.is_banned(v_uid) then raise exception 'BANNED'; end if;
  select * into v_old from public.fights where id = p_fight_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_old.author_id is distinct from v_uid and not public.is_admin(v_uid) then raise exception 'FORBIDDEN'; end if;
  if not public.is_admin(v_uid) then
    select display_name into v_pseudo from public.profiles where id = v_uid;
    if v_pseudo is null or char_length(btrim(v_pseudo)) < 2 then raise exception 'PROFILE_REQUIRED'; end if;
  end if;
  perform public.assert_fight_payload(p_encounter_id, p_turns, p_duration_seconds, p_video_url, p_description, p_game_version, p_participants, p_achievement_ids);

  select coalesce(jsonb_agg(jsonb_build_object('class_id', class_id, 'level', level, 'stuff', stuff) order by position), '[]'::jsonb)
    into v_old_participants
    from public.fight_participants where fight_id = p_fight_id;
  select coalesce(jsonb_agg(jsonb_build_object(
      'class_id', item.value->>'class_id',
      'level', (item.value->>'level')::integer,
      'stuff', nullif(btrim(coalesce(item.value->>'stuff', '')), '')
    ) order by item.ordinality), '[]'::jsonb)
    into v_new_participants
    from jsonb_array_elements(p_participants) with ordinality as item(value, ordinality);
  select coalesce(array_agg(achievement_id order by achievement_id), '{}'::text[])
    into v_old_achievements
    from public.fight_achievements where fight_id = p_fight_id;
  select coalesce(array_agg(distinct wanted order by wanted), '{}'::text[])
    into v_new_achievements
    from unnest(coalesce(p_achievement_ids, '{}'::text[])) as wanted;

  if v_old.encounter_id is distinct from p_encounter_id then v_changes := array_append(v_changes, 'encounter'); end if;
  if v_old.turns is distinct from p_turns then v_changes := array_append(v_changes, 'turns'); end if;
  if v_old.duration_seconds is distinct from p_duration_seconds then v_changes := array_append(v_changes, 'duration'); end if;
  if v_old.video_url is distinct from p_video_url then v_changes := array_append(v_changes, 'video'); end if;
  if v_old_participants is distinct from v_new_participants then v_changes := array_append(v_changes, 'composition'); end if;
  if v_old_achievements is distinct from v_new_achievements then v_changes := array_append(v_changes, 'achievements'); end if;

  delete from public.fight_participants where fight_id = p_fight_id;
  delete from public.fight_achievements where fight_id = p_fight_id;
  update public.fights
    set encounter_id = p_encounter_id, turns = p_turns, duration_seconds = p_duration_seconds,
        video_url = p_video_url, description = btrim(p_description), game_version = btrim(p_game_version)
    where id = p_fight_id;
  for v_entry in select value from jsonb_array_elements(p_participants) loop
    v_position := v_position + 1;
    insert into public.fight_participants (fight_id, position, class_id, level, stuff)
    values (p_fight_id, v_position, v_entry->>'class_id', (v_entry->>'level')::smallint, nullif(btrim(coalesce(v_entry->>'stuff', '')), ''));
  end loop;
  if p_achievement_ids is not null then
    insert into public.fight_achievements (fight_id, achievement_id, encounter_id)
    select distinct p_fight_id, wanted, p_encounter_id from unnest(p_achievement_ids) as wanted;
  end if;

  if cardinality(v_changes) > 0
     and v_old.published
     and v_old.author_id is not null
     and exists (select 1 from public.profiles p where p.id = v_old.author_id) then
    insert into public.user_notifications (user_id, author_id, fight_id, type, changes)
    select af.follower_id, v_old.author_id, p_fight_id, 'fight_updated', v_changes
    from public.author_follows af
    where af.author_id = v_old.author_id;
  end if;
end;
$$;

revoke all on function public.assert_fight_payload(text, integer, integer, text, text, text, jsonb, text[]) from public, anon, authenticated;
revoke all on function public.create_fight(text, integer, integer, text, text, text, jsonb, text[]) from public, anon, authenticated;
grant execute on function public.create_fight(text, integer, integer, text, text, text, jsonb, text[]) to authenticated;
revoke all on function public.update_fight(text, text, integer, integer, text, text, text, jsonb, text[]) from public, anon, authenticated;
grant execute on function public.update_fight(text, text, integer, integer, text, text, text, jsonb, text[]) to authenticated;

-- 3. Vue publique des combats : expose la version du jeu.
create or replace view public.fight_catalogue
with (security_invoker = true) as
select
  f.id,
  e.title,
  e.kind,
  e.level,
  f.turns,
  f.description,
  coalesce((
    select array_agg(c.name order by p.position)
    from public.fight_participants p
    join public.classes c on c.id = p.class_id
    where p.fight_id = f.id
  ), '{}'::text[]) as team,
  coalesce((
    select array_agg(b.name order by b.name)
    from public.bosses b
    where b.encounter_id = e.id
  ), '{}'::text[]) as bosses,
  coalesce((
    select array_agg(a.name order by a.name)
    from public.fight_achievements fa
    join public.achievements a on a.id = fa.achievement_id
    where fa.fight_id = f.id and a.encounter_id = e.id
  ), '{}'::text[]) as achievements,
  f.created_at,
  f.duration_seconds,
  coalesce((
    select jsonb_agg(jsonb_build_object('class_id', c.id, 'name', c.name, 'level', p.level, 'stuff', p.stuff, 'image', c.image) order by p.position)
    from public.fight_participants p
    join public.classes c on c.id = p.class_id
    where p.fight_id = f.id
  ), '[]'::jsonb) as participants,
  f.video_url,
  e.id as encounter_id,
  coalesce((
    select jsonb_agg(jsonb_build_object('name', b.name, 'image', b.image) order by b.name)
    from public.bosses b
    where b.encounter_id = e.id
  ), '[]'::jsonb) as boss_details,
  f.author_id,
  pr.display_name as author_name,
  coalesce((
    select jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name, 'image', a.image) order by a.name)
    from public.fight_achievements fa
    join public.achievements a on a.id = fa.achievement_id
    where fa.fight_id = f.id and a.encounter_id = e.id
  ), '[]'::jsonb) as achievement_details,
  public.search_norm(e.title || ' ' || coalesce((
    select string_agg(b.name, ' ' order by b.name)
    from public.bosses b
    where b.encounter_id = e.id
  ), '')) as search_text,
  (select count(*) from public.fight_participants p where p.fight_id = f.id)::integer as group_size,
  coalesce((select min(p.level) from public.fight_participants p where p.fight_id = f.id)::integer, 0) as min_level,
  coalesce((select max(p.level) from public.fight_participants p where p.fight_id = f.id)::integer, 0) as max_level,
  public.search_norm(pr.display_name) as author_search,
  coalesce(bc.badge_count, 0) as badge_count,
  pr.avatar_url as author_avatar_url,
  f.game_version
from public.fights f
join public.encounters e on e.id = f.encounter_id
left join public.profiles pr on pr.id = f.author_id
left join (
  select b.value ->> 'fight_id' as fight_id, count(*)::integer as badge_count
  from jsonb_array_elements(public.get_all_dungeon_badges()) b(value)
  group by b.value ->> 'fight_id'
) bc on bc.fight_id = f.id
where f.published;

revoke all on public.fight_catalogue from anon, authenticated;
grant select on public.fight_catalogue to anon, authenticated;

commit;
