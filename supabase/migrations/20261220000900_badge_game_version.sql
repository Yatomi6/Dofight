begin;

-- 1. Version du jeu : format chiffres/points, nullable pour les combats historiques.
alter table public.fights alter column game_version drop not null;
update public.fights set game_version = null where game_version = '3.8';
alter table public.fights drop constraint if exists fights_game_version_check;
alter table public.fights add constraint fights_game_version_check
  check (
    game_version is null
    or (
      char_length(game_version) between 1 and 30
      and game_version = btrim(game_version)
      and game_version ~ '^[0-9]+(\.[0-9]+){0,3}$'
    )
  );

-- 2. Les changements de version du jeu sont notifiés aux abonnés.
alter table public.user_notifications drop constraint if exists user_notifications_changes_check;
alter table public.user_notifications add constraint user_notifications_changes_check check (
  changes <@ array['encounter', 'turns', 'duration', 'version', 'video', 'composition', 'achievements', 'screenshots']::text[]
  and (
    (type = 'new_fight' and cardinality(changes) = 0)
    or (type = 'fight_updated' and cardinality(changes) > 0)
  )
);

-- 3. Validation de la version du jeu dans les RPC de publication/modification.
create or replace function public.assert_fight_payload(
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
     or char_length(btrim(p_game_version)) > 30
     or btrim(p_game_version) !~ '^[0-9]+(\.[0-9]+){0,3}$' then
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

create or replace function public.update_fight(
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
  if v_old.game_version is distinct from btrim(p_game_version) then v_changes := array_append(v_changes, 'version'); end if;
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
revoke all on function public.update_fight(text, text, integer, integer, text, text, text, jsonb, text[]) from public, anon, authenticated;
grant execute on function public.update_fight(text, text, integer, integer, text, text, text, jsonb, text[]) to authenticated;

-- 4. Badges de donjon : expose la version du jeu du combat dans chaque record.
create or replace function public.get_dungeon_badges(p_encounter_id text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with target as (
    select e.id
    from public.encounters e
    where e.id = p_encounter_id
      and e.kind = 'Donjon'
  ),
  fight_rows as (
    select
      f.id as fight_id,
      f.duration_seconds,
      f.turns,
      f.created_at,
      f.author_id,
      pr.display_name as author_name,
      pr.avatar_url as author_avatar_url,
      f.game_version,
      (select count(*) from public.fight_participants p where p.fight_id = f.id)::int as group_size,
      coalesce((select min(p.level) from public.fight_participants p where p.fight_id = f.id), 0)::int as min_level,
      coalesce((select max(p.level) from public.fight_participants p where p.fight_id = f.id), 0)::int as max_level,
      coalesce((
        select jsonb_agg(c.name order by p.position)
        from public.fight_participants p
        join public.classes c on c.id = p.class_id
        where p.fight_id = f.id
      ), '[]'::jsonb) as team
    from public.fights f
    join target t on t.id = f.encounter_id
    left join public.profiles pr on pr.id = f.author_id
    where f.published
  ),
  fight_badges as (
    select
      fr.*,
      jsonb_build_object(
        'fight_id', fr.fight_id,
        'duration_seconds', fr.duration_seconds,
        'turns', fr.turns,
        'group_size', fr.group_size,
        'min_level', fr.min_level,
        'max_level', fr.max_level,
        'team', fr.team,
        'created_at', fr.created_at,
        'author_id', fr.author_id,
        'author_name', fr.author_name,
        'author_avatar_url', fr.author_avatar_url,
        'game_version', fr.game_version
      ) as badge
    from fight_rows fr
  ),
  general_fastest as (
    select badge from fight_badges
    order by duration_seconds, turns, created_at, fight_id
    limit 1
  ),
  general_fastest_solo as (
    select badge from fight_badges
    where group_size = 1
    order by duration_seconds, turns, created_at, fight_id
    limit 1
  ),
  general_lowest_solo as (
    select badge from fight_badges
    where group_size = 1
    order by min_level, turns, created_at, fight_id
    limit 1
  ),
  general_fewest_turns_solo as (
    select badge from fight_badges
    where group_size = 1
    order by turns, duration_seconds, created_at, fight_id
    limit 1
  ),
  general_fewest_turns_group as (
    select badge from fight_badges
    where group_size > 1
    order by turns, duration_seconds, created_at, fight_id
    limit 1
  ),
  class_fastest as (
    select
      fp.class_id,
      c.name as class_name,
      c.image as class_image,
      (array_agg(fb.badge order by fb.duration_seconds, fb.turns, fb.created_at, fb.fight_id))[1] as badge
    from fight_badges fb
    join (select distinct fight_id, class_id from public.fight_participants) fp on fp.fight_id = fb.fight_id
    join public.classes c on c.id = fp.class_id
    where fb.group_size = 1
    group by fp.class_id, c.name, c.image
  ),
  class_lowest as (
    select
      fp.class_id,
      c.name as class_name,
      c.image as class_image,
      (array_agg(fb.badge order by fb.min_level, fb.turns, fb.created_at, fb.fight_id))[1] as badge
    from fight_badges fb
    join (select distinct fight_id, class_id from public.fight_participants) fp on fp.fight_id = fb.fight_id
    join public.classes c on c.id = fp.class_id
    where fb.group_size = 1
    group by fp.class_id, c.name, c.image
  ),
  class_fewest_turns as (
    select
      fp.class_id,
      c.name as class_name,
      c.image as class_image,
      (array_agg(fb.badge order by fb.turns, fb.duration_seconds, fb.created_at, fb.fight_id))[1] as badge
    from fight_badges fb
    join (select distinct fight_id, class_id from public.fight_participants) fp on fp.fight_id = fb.fight_id
    join public.classes c on c.id = fp.class_id
    where fb.group_size = 1
    group by fp.class_id, c.name, c.image
  ),
  class_badges as (
    select
      coalesce(cf.class_id, cl.class_id, ct.class_id) as class_id,
      coalesce(cf.class_name, cl.class_name, ct.class_name) as class_name,
      coalesce(cf.class_image, cl.class_image, ct.class_image) as class_image,
      cf.badge as fastest,
      cl.badge as lowest_level,
      ct.badge as fewest_turns
    from class_fastest cf
    full join class_lowest cl on cl.class_id = cf.class_id
    full join class_fewest_turns ct on ct.class_id = coalesce(cf.class_id, cl.class_id)
  )
  select jsonb_build_object(
    'general', jsonb_build_object(
      'fastest', (select badge from general_fastest),
      'fastest_solo', (select badge from general_fastest_solo),
      'lowest_level_solo', (select badge from general_lowest_solo),
      'fewest_turns_solo', (select badge from general_fewest_turns_solo),
      'fewest_turns_group', (select badge from general_fewest_turns_group)
    ),
    'classes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'class_id', class_id,
        'class_name', class_name,
        'class_image', class_image,
        'fastest', fastest,
        'lowest_level', lowest_level,
        'fewest_turns', fewest_turns
      ) order by class_name, class_id)
      from class_badges
    ), '[]'::jsonb)
  );
$$;
revoke all on function public.get_dungeon_badges(text) from public;
grant execute on function public.get_dungeon_badges(text) to anon, authenticated;

notify pgrst, 'reload schema';

commit;
