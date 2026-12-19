begin;

-- 1. Administrateur initial et helpers.
insert into public.admin_users (id)
select '87e04ad3-ec47-493b-821b-91c7387930b4'
where exists (select 1 from auth.users where id = '87e04ad3-ec47-493b-821b-91c7387930b4')
on conflict (id) do nothing;

create or replace function public.is_admin(p_uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admin_users where id = p_uid);
$$;

-- 2. Pseudo unique (insensible à la casse et aux espaces de bord).
create unique index if not exists profiles_display_name_unique
  on public.profiles (lower(btrim(display_name)));

-- 3. Comptes bannis.
create table if not exists public.banned_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  reason text not null default '' check (char_length(reason) <= 500),
  banned_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.banned_users enable row level security;
revoke all on public.banned_users from anon, authenticated;
grant select, insert, update, delete on public.banned_users to authenticated;
create policy banned_self_read on public.banned_users for select to authenticated
  using (user_id = (select auth.uid()));
create policy banned_admin_all on public.banned_users for all to authenticated
  using (public.is_admin((select auth.uid())))
  with check (public.is_admin((select auth.uid())));

create or replace function public.is_banned(p_uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.banned_users where user_id = p_uid);
$$;

-- 4. Signalements de publications.
create table if not exists public.fight_reports (
  id uuid primary key default gen_random_uuid(),
  fight_id text not null references public.fights(id) on delete cascade,
  reporter_id uuid references auth.users(id) on delete set null,
  reason text not null check (reason in ('spam', 'insulte', 'contenu_illegal', 'erreur', 'autre')),
  message text not null default '' check (char_length(message) <= 1000),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references auth.users(id) on delete set null,
  unique (fight_id, reporter_id)
);
alter table public.fight_reports enable row level security;
revoke all on public.fight_reports from anon, authenticated;
grant select, insert, update, delete on public.fight_reports to authenticated;
create policy report_insert_own on public.fight_reports for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and not public.is_banned((select auth.uid()))
    and exists (select 1 from public.fights f where f.id = fight_id and f.published)
  );
create policy report_self_read on public.fight_reports for select to authenticated
  using (reporter_id = (select auth.uid()));
create policy report_admin_read on public.fight_reports for select to authenticated
  using (public.is_admin((select auth.uid())));
create policy report_admin_update on public.fight_reports for update to authenticated
  using (public.is_admin((select auth.uid())))
  with check (public.is_admin((select auth.uid())));
create policy report_admin_delete on public.fight_reports for delete to authenticated
  using (public.is_admin((select auth.uid())));

create or replace function public.limit_fight_reports()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if new.reporter_id is distinct from v_uid then raise exception 'FORBIDDEN'; end if;
  if public.is_banned(v_uid) then raise exception 'BANNED'; end if;
  if (select count(*) from public.fight_reports
      where reporter_id = v_uid and created_at > now() - interval '24 hours') >= 20 then
    raise exception 'RATE_DAILY';
  end if;
  return new;
end;
$$;
drop trigger if exists fight_reports_limit on public.fight_reports;
create trigger fight_reports_limit before insert on public.fight_reports
  for each row execute function public.limit_fight_reports();

-- 5. Journal des modifications d'administration.
create table if not exists public.admin_audit_log (
  id bigserial primary key,
  admin_id uuid references auth.users(id) on delete set null,
  action text not null,
  table_name text not null,
  row_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.admin_audit_log enable row level security;
revoke all on public.admin_audit_log from anon, authenticated;
grant select on public.admin_audit_log to authenticated;
create policy audit_admin_read on public.admin_audit_log for select to authenticated
  using (public.is_admin((select auth.uid())));
create index if not exists admin_audit_log_created_idx on public.admin_audit_log (created_at desc);

create or replace function public.log_admin_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_old jsonb;
  v_new jsonb;
  v_row_id text;
begin
  if v_uid is null or not public.is_admin(v_uid) then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;
  if tg_op in ('UPDATE', 'DELETE') then v_old := to_jsonb(old); end if;
  if tg_op in ('INSERT', 'UPDATE') then v_new := to_jsonb(new); end if;
  if tg_table_name = 'fights' then
    v_old := v_old - 'description';
    v_new := v_new - 'description';
  end if;
  v_row_id := coalesce(v_new->>'id', v_old->>'id', v_new->>'user_id', v_old->>'user_id', v_new->>'fight_id', v_old->>'fight_id');
  insert into public.admin_audit_log (admin_id, action, table_name, row_id, details)
  values (v_uid, tg_op, tg_table_name, v_row_id, jsonb_build_object('old', v_old, 'new', v_new));
  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$$;

-- 6. Politiques d'administration : lecture de toutes les publications et profils, gestion des admins.
drop policy if exists admin_fights_read on public.fights;
create policy admin_fights_read on public.fights for select to authenticated
  using (public.is_admin((select auth.uid())));
drop policy if exists own_fights_read on public.fights;
create policy own_fights_read on public.fights for select to authenticated
  using (author_id = (select auth.uid()));
drop policy if exists admin_fights_update on public.fights;
create policy admin_fights_update on public.fights for update to authenticated
  using (public.is_admin((select auth.uid())))
  with check (public.is_admin((select auth.uid())));
drop policy if exists admin_fights_delete on public.fights;
create policy admin_fights_delete on public.fights for delete to authenticated
  using (public.is_admin((select auth.uid())));

drop policy if exists profiles_admin_read on public.profiles;
create policy profiles_admin_read on public.profiles for select to authenticated
  using (public.is_admin((select auth.uid())));

grant select, insert, delete on public.admin_users to authenticated;
drop policy if exists admin_users_admin_all on public.admin_users;
create policy admin_users_admin_all on public.admin_users for all to authenticated
  using (public.is_admin((select auth.uid())))
  with check (public.is_admin((select auth.uid())));

-- 7. Écriture des publications uniquement via fonctions serveur validées.
drop policy if exists own_fights_insert on public.fights;
drop policy if exists own_fights_update on public.fights;
drop policy if exists own_participants_insert on public.fight_participants;
drop policy if exists own_participants_delete on public.fight_participants;
drop policy if exists own_achievements_insert on public.fight_achievements;
drop policy if exists own_achievements_delete on public.fight_achievements;

revoke all on public.fights from authenticated;
grant select on public.fights to authenticated;
grant delete on public.fights to authenticated;
grant update (published) on public.fights to authenticated;

revoke all on public.fight_participants from authenticated;
grant select on public.fight_participants to authenticated;
revoke all on public.fight_achievements from authenticated;
grant select on public.fight_achievements to authenticated;

create or replace function public.assert_fight_payload(
  p_encounter_id text,
  p_turns integer,
  p_duration_seconds integer,
  p_video_url text,
  p_description text,
  p_participants jsonb,
  p_achievement_ids text[]
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kind text;
  v_demo boolean;
begin
  if p_turns is null or p_turns < 1 or p_turns > 1000 then raise exception 'INVALID_TURNS'; end if;
  if p_duration_seconds is null or p_duration_seconds < 1 or p_duration_seconds > 86400 then raise exception 'INVALID_DURATION'; end if;
  if p_description is null or char_length(btrim(p_description)) < 1 or char_length(p_description) > 10000 then raise exception 'INVALID_DESCRIPTION'; end if;
  if p_video_url is null or char_length(p_video_url) > 500 or p_video_url !~* '^https?://' then raise exception 'INVALID_VIDEO'; end if;
  select kind, is_demo into v_kind, v_demo from public.encounters where id = p_encounter_id;
  if not found or v_kind <> 'Donjon' or v_demo then raise exception 'INVALID_ENCOUNTER'; end if;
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

create or replace function public.create_fight(
  p_encounter_id text,
  p_turns integer,
  p_duration_seconds integer,
  p_video_url text,
  p_description text,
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
  perform public.assert_fight_payload(p_encounter_id, p_turns, p_duration_seconds, p_video_url, p_description, p_participants, p_achievement_ids);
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
  insert into public.fights (id, encounter_id, author_id, turns, duration_seconds, video_url, description, published)
  values (v_id, p_encounter_id, v_uid, p_turns, p_duration_seconds, p_video_url, btrim(p_description), true);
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
  v_author uuid;
  v_pseudo text;
  v_entry jsonb;
  v_position integer := 0;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if public.is_banned(v_uid) then raise exception 'BANNED'; end if;
  select author_id into v_author from public.fights where id = p_fight_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_author is distinct from v_uid and not public.is_admin(v_uid) then raise exception 'FORBIDDEN'; end if;
  if not public.is_admin(v_uid) then
    select display_name into v_pseudo from public.profiles where id = v_uid;
    if v_pseudo is null or char_length(btrim(v_pseudo)) < 2 then raise exception 'PROFILE_REQUIRED'; end if;
  end if;
  perform public.assert_fight_payload(p_encounter_id, p_turns, p_duration_seconds, p_video_url, p_description, p_participants, p_achievement_ids);
  update public.fights
    set encounter_id = p_encounter_id, turns = p_turns, duration_seconds = p_duration_seconds,
        video_url = p_video_url, description = btrim(p_description)
    where id = p_fight_id;
  delete from public.fight_participants where fight_id = p_fight_id;
  delete from public.fight_achievements where fight_id = p_fight_id;
  for v_entry in select value from jsonb_array_elements(p_participants) loop
    v_position := v_position + 1;
    insert into public.fight_participants (fight_id, position, class_id, level, stuff)
    values (p_fight_id, v_position, v_entry->>'class_id', (v_entry->>'level')::smallint, nullif(btrim(coalesce(v_entry->>'stuff', '')), ''));
  end loop;
  if p_achievement_ids is not null then
    insert into public.fight_achievements (fight_id, achievement_id, encounter_id)
    select distinct p_fight_id, wanted, p_encounter_id from unnest(p_achievement_ids) as wanted;
  end if;
end;
$$;

-- 8. Suppression de son compte : supprime ses publications, signalements, profil et compte Auth.
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  delete from public.fight_reports where reporter_id = v_uid;
  delete from public.fights where author_id = v_uid;
  delete from public.profiles where id = v_uid;
  delete from auth.users where id = v_uid;
end;
$$;

-- 9. Droits d'exécution des fonctions.
revoke all on function public.is_admin(uuid) from public, anon;
grant execute on function public.is_admin(uuid) to authenticated;
revoke all on function public.is_banned(uuid) from public, anon, authenticated;
revoke all on function public.assert_fight_payload(text, integer, integer, text, text, jsonb, text[]) from public, anon, authenticated;
revoke all on function public.create_fight(text, integer, integer, text, text, jsonb, text[]) from public, anon, authenticated;
grant execute on function public.create_fight(text, integer, integer, text, text, jsonb, text[]) to authenticated;
revoke all on function public.update_fight(text, text, integer, integer, text, text, jsonb, text[]) from public, anon, authenticated;
grant execute on function public.update_fight(text, text, integer, integer, text, text, jsonb, text[]) to authenticated;
revoke all on function public.delete_own_account() from public, anon, authenticated;
grant execute on function public.delete_own_account() to authenticated;
revoke all on function public.limit_fight_reports() from public, anon, authenticated;
revoke all on function public.log_admin_change() from public, anon, authenticated;

-- 10. Déclencheurs du journal d'audit.
drop trigger if exists audit_classes on public.classes;
create trigger audit_classes after insert or update or delete on public.classes
  for each row execute function public.log_admin_change();
drop trigger if exists audit_encounters on public.encounters;
create trigger audit_encounters after insert or update or delete on public.encounters
  for each row execute function public.log_admin_change();
drop trigger if exists audit_bosses on public.bosses;
create trigger audit_bosses after insert or update or delete on public.bosses
  for each row execute function public.log_admin_change();
drop trigger if exists audit_achievements on public.achievements;
create trigger audit_achievements after insert or update or delete on public.achievements
  for each row execute function public.log_admin_change();
drop trigger if exists audit_fights on public.fights;
create trigger audit_fights after insert or update or delete on public.fights
  for each row execute function public.log_admin_change();
drop trigger if exists audit_admin_users on public.admin_users;
create trigger audit_admin_users after insert or update or delete on public.admin_users
  for each row execute function public.log_admin_change();
drop trigger if exists audit_banned_users on public.banned_users;
create trigger audit_banned_users after insert or update or delete on public.banned_users
  for each row execute function public.log_admin_change();
drop trigger if exists audit_fight_reports on public.fight_reports;
create trigger audit_fight_reports after insert or update or delete on public.fight_reports
  for each row execute function public.log_admin_change();

-- 11. Index utiles aux performances.
create index if not exists fights_author_created_idx on public.fights (author_id, created_at desc);
create index if not exists fights_published_created_idx on public.fights (published, created_at desc);
create index if not exists bosses_encounter_idx on public.bosses (encounter_id);
create index if not exists achievements_encounter_idx on public.achievements (encounter_id);
create index if not exists fight_reports_status_idx on public.fight_reports (status, created_at desc);

commit;
