begin;

-- 1. Réglages publics du site : message global, mode de maintenance et suspensions ciblées.
--    Une seule ligne (id = true). Lecture publique, écriture réservée aux administrateurs.
create table if not exists public.site_settings (
  id boolean primary key default true check (id),
  global_message text not null default '',
  maintenance_mode text not null default 'normal',
  suspend_signups boolean not null default false,
  suspend_publications boolean not null default false,
  suspend_screenshots boolean not null default false,
  suspend_ads boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  constraint site_settings_message_check check (char_length(global_message) <= 500),
  constraint site_settings_mode_check check (maintenance_mode in ('normal', 'read_only', 'full'))
);

insert into public.site_settings (id) values (true) on conflict (id) do nothing;

alter table public.site_settings enable row level security;
revoke all on public.site_settings from anon, authenticated;
grant select on public.site_settings to anon, authenticated;
grant update on public.site_settings to authenticated;

drop policy if exists site_settings_public_read on public.site_settings;
create policy site_settings_public_read on public.site_settings for select to anon, authenticated
  using (true);
drop policy if exists site_settings_admin_update on public.site_settings;
create policy site_settings_admin_update on public.site_settings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create or replace function public.prepare_site_settings()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.id := true;
  new.global_message := btrim(coalesce(new.global_message, ''));
  new.maintenance_mode := coalesce(nullif(btrim(new.maintenance_mode), ''), 'normal');
  new.suspend_signups := coalesce(new.suspend_signups, false);
  new.suspend_publications := coalesce(new.suspend_publications, false);
  new.suspend_screenshots := coalesce(new.suspend_screenshots, false);
  new.suspend_ads := coalesce(new.suspend_ads, false);
  new.updated_at := now();
  if auth.uid() is not null then
    new.updated_by := auth.uid();
  end if;
  return new;
end;
$$;
revoke all on function public.prepare_site_settings() from public, anon, authenticated;
drop trigger if exists prepare_site_settings on public.site_settings;
create trigger prepare_site_settings before insert or update on public.site_settings
  for each row execute function public.prepare_site_settings();

drop trigger if exists audit_site_settings on public.site_settings;
create trigger audit_site_settings after insert or update or delete on public.site_settings
  for each row execute function public.log_admin_change();

-- 2. Lecture des restrictions : code de blocage d'écriture et indicateur public.
create or replace function public.site_write_block_code(p_scope text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
    when s.maintenance_mode = 'full' then 'SERVICE_MAINTENANCE'
    when s.maintenance_mode = 'read_only' then 'SERVICE_READ_ONLY'
    when p_scope = 'signups' and s.suspend_signups then 'SIGNUPS_SUSPENDED'
    when p_scope = 'publications' and s.suspend_publications then 'PUBLICATIONS_SUSPENDED'
    when p_scope = 'screenshots' and s.suspend_screenshots then 'SCREENSHOTS_SUSPENDED'
    else null
  end
  from public.site_settings s
  where s.id;
$$;
revoke all on function public.site_write_block_code(text) from public, anon, authenticated;
grant execute on function public.site_write_block_code(text) to anon, authenticated;

create or replace function public.site_restriction_active(p_restriction text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case p_restriction
    when 'signups' then coalesce((select suspend_signups from public.site_settings where id), false)
    when 'publications' then coalesce((select suspend_publications from public.site_settings where id), false)
    when 'screenshots' then coalesce((select suspend_screenshots from public.site_settings where id), false)
    when 'ads' then coalesce((select suspend_ads from public.site_settings where id), false)
    else false
  end;
$$;
revoke all on function public.site_restriction_active(text) from public, anon, authenticated;
grant execute on function public.site_restriction_active(text) to anon, authenticated;

-- 3. Garde-fou des écritures directes (PostgREST, rôles anon et authenticated) :
--    les modes lecture seule et maintenance bloquent toutes les écritures des comptes
--    non administrateurs ; les suspensions ciblées bloquent leur périmètre.
--    Les rôles de service, les migrations et les administrateurs ne sont pas bloqués.
create or replace function public.assert_site_write_allowed(p_scope text)
returns void
language plpgsql
set search_path = public
as $$
declare
  v_role text := current_user;
  v_code text;
begin
  if v_role not in ('anon', 'authenticated') then
    return;
  end if;
  if auth.uid() is not null and public.is_admin() then
    return;
  end if;
  v_code := public.site_write_block_code(p_scope);
  if v_code is not null then
    raise exception '%', v_code;
  end if;
end;
$$;
revoke all on function public.assert_site_write_allowed(text) from public, anon, authenticated;
grant execute on function public.assert_site_write_allowed(text) to anon, authenticated;

create or replace function public.enforce_site_restrictions()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  perform public.assert_site_write_allowed(tg_argv[0]);
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;
revoke all on function public.enforce_site_restrictions() from public, anon, authenticated;

create or replace function public.enforce_storage_site_restrictions()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_bucket text;
begin
  if tg_op = 'DELETE' then
    v_bucket := old.bucket_id;
  else
    v_bucket := new.bucket_id;
  end if;
  if v_bucket = 'fight-screenshots' then
    perform public.assert_site_write_allowed('screenshots');
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;
revoke all on function public.enforce_storage_site_restrictions() from public, anon, authenticated;

-- 4. Déclencheurs sur les tables d'écriture des comptes.
--    profiles : l'insertion correspond à une inscription ; les autres écritures sont
--    bloquées en mode lecture seule ou maintenance.
drop trigger if exists site_restrict_profiles_insert on public.profiles;
create trigger site_restrict_profiles_insert before insert on public.profiles
  for each row execute function public.enforce_site_restrictions('signups');
drop trigger if exists site_restrict_profiles_write on public.profiles;
create trigger site_restrict_profiles_write before update or delete on public.profiles
  for each row execute function public.enforce_site_restrictions('general');

-- publications et leurs compositions / succès
drop trigger if exists site_restrict_fights on public.fights;
create trigger site_restrict_fights before insert or update or delete on public.fights
  for each row execute function public.enforce_site_restrictions('publications');
drop trigger if exists site_restrict_fight_participants on public.fight_participants;
create trigger site_restrict_fight_participants before insert or update or delete on public.fight_participants
  for each row execute function public.enforce_site_restrictions('publications');
drop trigger if exists site_restrict_fight_achievements on public.fight_achievements;
create trigger site_restrict_fight_achievements before insert or update or delete on public.fight_achievements
  for each row execute function public.enforce_site_restrictions('publications');

-- captures : lignes métier et objets du bucket fight-screenshots
drop trigger if exists site_restrict_fight_screenshots on public.fight_screenshots;
create trigger site_restrict_fight_screenshots before insert or update or delete on public.fight_screenshots
  for each row execute function public.enforce_site_restrictions('screenshots');
drop trigger if exists site_restrict_storage_objects on storage.objects;
create trigger site_restrict_storage_objects before insert or update or delete on storage.objects
  for each row execute function public.enforce_storage_site_restrictions();

-- autres écritures communautaires : bloquées en lecture seule ou maintenance
drop trigger if exists site_restrict_guide_entries on public.guide_entries;
create trigger site_restrict_guide_entries before insert or update or delete on public.guide_entries
  for each row execute function public.enforce_site_restrictions('general');
drop trigger if exists site_restrict_fight_favorites on public.fight_favorites;
create trigger site_restrict_fight_favorites before insert or update or delete on public.fight_favorites
  for each row execute function public.enforce_site_restrictions('general');
drop trigger if exists site_restrict_author_follows on public.author_follows;
create trigger site_restrict_author_follows before insert or update or delete on public.author_follows
  for each row execute function public.enforce_site_restrictions('general');
drop trigger if exists site_restrict_user_notifications on public.user_notifications;
create trigger site_restrict_user_notifications before insert or update or delete on public.user_notifications
  for each row execute function public.enforce_site_restrictions('general');
drop trigger if exists site_restrict_fight_reports on public.fight_reports;
create trigger site_restrict_fight_reports before insert or update or delete on public.fight_reports
  for each row execute function public.enforce_site_restrictions('general');
drop trigger if exists site_restrict_fight_timestamps on public.fight_timestamps;
create trigger site_restrict_fight_timestamps before insert or update or delete on public.fight_timestamps
  for each row execute function public.enforce_site_restrictions('general');
drop trigger if exists site_restrict_saved_filters on public.saved_filters;
create trigger site_restrict_saved_filters before insert or update or delete on public.saved_filters
  for each row execute function public.enforce_site_restrictions('general');

-- 5. Annonces (/soutenir) : les publicités sont masquées aux visiteurs quand elles sont suspendues.
drop policy if exists support_entries_public_read on public.support_entries;
create policy support_entries_public_read on public.support_entries for select to anon, authenticated
  using (active and (kind = 'link' or not public.site_restriction_active('ads')));

-- 6. RPC de publication et de modification : contrôle explicite des restrictions
--    (les fonctions security definer ne sont pas soumises aux déclencheurs ci-dessus).
create or replace function public.create_fight(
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
  v_block text;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if public.is_banned(v_uid) then raise exception 'BANNED'; end if;
  if not public.is_admin(v_uid) then
    v_block := public.site_write_block_code('publications');
    if v_block is not null then raise exception '%', v_block; end if;
  end if;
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
  v_block text;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if public.is_banned(v_uid) then raise exception 'BANNED'; end if;
  select * into v_old from public.fights where id = p_fight_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_old.author_id is distinct from v_uid and not public.is_admin(v_uid) then raise exception 'FORBIDDEN'; end if;
  if not public.is_admin(v_uid) then
    v_block := public.site_write_block_code('publications');
    if v_block is not null then raise exception '%', v_block; end if;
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

revoke all on function public.create_fight(text, integer, integer, text, text, text, jsonb, text[]) from public, anon, authenticated;
grant execute on function public.create_fight(text, integer, integer, text, text, text, jsonb, text[]) to authenticated;
revoke all on function public.update_fight(text, text, integer, integer, text, text, text, jsonb, text[]) from public, anon, authenticated;
grant execute on function public.update_fight(text, text, integer, integer, text, text, text, jsonb, text[]) to authenticated;

-- 7. Notification des captures et suppression de compte : mêmes contrôles explicites.
create or replace function public.notify_fight_screenshots(p_fight_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_fight record;
  v_block text;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if public.is_banned(v_uid) then raise exception 'BANNED'; end if;
  if not public.is_admin(v_uid) then
    v_block := public.site_write_block_code('screenshots');
    if v_block is not null then raise exception '%', v_block; end if;
  end if;
  select author_id, published into v_fight from public.fights where id = p_fight_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_fight.author_id is distinct from v_uid and not public.is_admin(v_uid) then raise exception 'FORBIDDEN'; end if;
  if v_fight.published
     and v_fight.author_id is not null
     and exists (select 1 from public.profiles p where p.id = v_fight.author_id) then
    insert into public.user_notifications (user_id, author_id, fight_id, type, changes)
    select af.follower_id, v_fight.author_id, p_fight_id, 'fight_updated', array['screenshots']
    from public.author_follows af
    where af.author_id = v_fight.author_id;
  end if;
end;
$$;
revoke all on function public.notify_fight_screenshots(text) from public, anon, authenticated;
grant execute on function public.notify_fight_screenshots(text) to authenticated;

create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_block text;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.is_admin(v_uid) then
    v_block := public.site_write_block_code('general');
    if v_block is not null then raise exception '%', v_block; end if;
  end if;
  perform set_config('dofight.account_deletion', 'on', true);
  update public.fight_reports set reporter_id = null where reporter_id = v_uid;
  delete from public.fights where author_id = v_uid;
  delete from public.profiles where id = v_uid;
  delete from auth.users where id = v_uid;
  perform set_config('dofight.account_deletion', 'off', true);
end;
$$;
revoke all on function public.delete_own_account() from public, anon, authenticated;
grant execute on function public.delete_own_account() to authenticated;

commit;
