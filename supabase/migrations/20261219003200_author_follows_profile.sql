begin;

-- 1. Profil public personnalisable : bio et liens (5 maximum, validation fine côté application).
alter table public.profiles add column if not exists bio text not null default '';
alter table public.profiles drop constraint if exists profiles_bio_check;
alter table public.profiles add constraint profiles_bio_check check (char_length(bio) <= 1000);
alter table public.profiles add column if not exists links jsonb not null default '[]'::jsonb;
alter table public.profiles drop constraint if exists profiles_links_check;
alter table public.profiles add constraint profiles_links_check check (
  jsonb_typeof(links) = 'array' and jsonb_array_length(links) <= 5
);
grant select (bio, links) on public.profiles to anon;

-- 2. Suivi d'auteurs : chaque utilisateur lit et gère ses propres suivis.
create table if not exists public.author_follows (
  follower_id uuid not null references auth.users(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, author_id),
  constraint author_follows_not_self check (follower_id <> author_id)
);
alter table public.author_follows enable row level security;
revoke all on public.author_follows from anon, authenticated;
grant select, insert, delete on public.author_follows to authenticated;
drop policy if exists author_follows_select_own on public.author_follows;
create policy author_follows_select_own on public.author_follows for select to authenticated
  using (follower_id = (select auth.uid()));
drop policy if exists author_follows_insert_own on public.author_follows;
create policy author_follows_insert_own on public.author_follows for insert to authenticated
  with check (follower_id = (select auth.uid()) and author_id <> (select auth.uid()));
drop policy if exists author_follows_delete_own on public.author_follows;
create policy author_follows_delete_own on public.author_follows for delete to authenticated
  using (follower_id = (select auth.uid()));
create index if not exists author_follows_author_idx on public.author_follows (author_id, created_at desc);
create index if not exists author_follows_follower_idx on public.author_follows (follower_id, created_at desc);

create or replace function public.get_author_follower_count(p_author_id uuid)
returns bigint
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::bigint from public.author_follows where author_id = p_author_id;
$$;
revoke all on function public.get_author_follower_count(uuid) from public, anon;
grant execute on function public.get_author_follower_count(uuid) to anon, authenticated;

-- 3. Notifications des abonnés : nouveaux combats et modifications hors description.
create table if not exists public.user_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  author_id uuid references public.profiles(id) on delete set null,
  fight_id text references public.fights(id) on delete cascade,
  type text not null check (type in ('new_fight', 'fight_updated')),
  changes text[] not null default '{}'::text[],
  created_at timestamptz not null default now(),
  read_at timestamptz,
  constraint user_notifications_changes_check check (
    changes <@ array['encounter', 'turns', 'duration', 'video', 'composition', 'achievements']::text[]
    and (
      (type = 'new_fight' and cardinality(changes) = 0)
      or (type = 'fight_updated' and cardinality(changes) > 0)
    )
  )
);
alter table public.user_notifications enable row level security;
revoke all on public.user_notifications from anon, authenticated;
grant select, delete on public.user_notifications to authenticated;
grant update (read_at) on public.user_notifications to authenticated;
drop policy if exists user_notifications_select_own on public.user_notifications;
create policy user_notifications_select_own on public.user_notifications for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists user_notifications_update_own on public.user_notifications;
create policy user_notifications_update_own on public.user_notifications for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
drop policy if exists user_notifications_delete_own on public.user_notifications;
create policy user_notifications_delete_own on public.user_notifications for delete to authenticated
  using (user_id = (select auth.uid()));
create index if not exists user_notifications_user_created_idx on public.user_notifications (user_id, created_at desc);
create index if not exists user_notifications_user_unread_idx on public.user_notifications (user_id, read_at);
create index if not exists user_notifications_fight_idx on public.user_notifications (fight_id);

-- Nouveau combat publié : prévenir les abonnés de l'auteur (donjons publiés uniquement).
create or replace function public.notify_new_fight()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.published
     and new.author_id is not null
     and exists (select 1 from public.encounters e where e.id = new.encounter_id and e.kind = 'Donjon')
     and exists (select 1 from public.profiles p where p.id = new.author_id) then
    insert into public.user_notifications (user_id, author_id, fight_id, type)
    select af.follower_id, new.author_id, new.id, 'new_fight'
    from public.author_follows af
    where af.author_id = new.author_id;
  end if;
  return new;
end;
$$;
revoke all on function public.notify_new_fight() from public, anon, authenticated;
drop trigger if exists fight_notify_new on public.fights;
create trigger fight_notify_new after insert on public.fights
  for each row execute function public.notify_new_fight();

-- Modification d'un combat : notifier uniquement si une donnée cruciale change (jamais la description).
create or replace function public.update_fight(
  p_fight_id text,
  p_encounter_id text,
  p_turns integer,
  p_duration_seconds integer,
  p_video_url text,
  p_description text,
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
  perform public.assert_fight_payload(p_encounter_id, p_turns, p_duration_seconds, p_video_url, p_description, p_participants, p_achievement_ids);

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
        video_url = p_video_url, description = btrim(p_description)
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
revoke all on function public.update_fight(text, text, integer, integer, text, text, jsonb, text[]) from public, anon, authenticated;
grant execute on function public.update_fight(text, text, integer, integer, text, text, jsonb, text[]) to authenticated;

commit;
