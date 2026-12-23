begin;

-- Phase C — Confiance et modération.
-- Rôle modérateur restreint, signalements multi-cibles, sanctions et historique,
-- demandes de retrait sans compte, acceptation versionnée des CGU.

-- 1. Rôle modérateur : accès limité aux signalements, sanctions et retraits.
create table if not exists public.moderator_users (
  id uuid primary key references auth.users(id) on delete cascade
);
alter table public.moderator_users enable row level security;
revoke all on public.moderator_users from anon, authenticated;
grant select, insert, delete on public.moderator_users to authenticated;

alter table public.banned_users add column if not exists expires_at timestamptz;

create or replace function public.is_banned(p_uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.banned_users
    where user_id = p_uid and (expires_at is null or expires_at > now())
  );
$$;

create or replace function public.is_moderator(p_uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select (
      exists (select 1 from public.admin_users where id = p_uid)
      or exists (select 1 from public.moderator_users where id = p_uid)
    )
    and not public.is_banned(p_uid)
    and not exists (select 1 from public.account_removals where user_id = p_uid);
$$;

create or replace function public.is_moderator()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_moderator(auth.uid());
$$;

revoke all on function public.is_moderator(uuid), public.is_moderator() from public, anon, authenticated;
grant execute on function public.is_moderator(uuid), public.is_moderator() to authenticated;

drop policy if exists moderator_read on public.moderator_users;
create policy moderator_read on public.moderator_users for select to authenticated
  using (id = (select auth.uid()) or public.is_admin());
drop policy if exists moderator_admin_write on public.moderator_users;
create policy moderator_admin_write on public.moderator_users for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop trigger if exists audit_moderator_users on public.moderator_users;
create trigger audit_moderator_users after insert or update or delete on public.moderator_users
  for each row execute function public.log_admin_change();

-- 2. Sanctions : avertissements, suspensions temporaires, bannissements définitifs et levées.
create table if not exists public.user_sanctions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('warning', 'suspension')),
  reason text not null check (char_length(btrim(reason)) between 3 and 500),
  issued_by uuid references auth.users(id) on delete set null,
  issued_at timestamptz not null default now(),
  expires_at timestamptz,
  lifted_at timestamptz,
  lifted_by uuid references auth.users(id) on delete set null,
  lift_reason text not null default '' check (char_length(lift_reason) <= 500),
  constraint user_sanctions_expiry_check check (expires_at is null or expires_at > issued_at),
  constraint user_sanctions_warning_shape_check check (
    kind = 'suspension' or (expires_at is null and lifted_at is null and lifted_by is null)
  )
);
create index if not exists user_sanctions_user_idx on public.user_sanctions (user_id, issued_at desc);
alter table public.user_sanctions enable row level security;
revoke all on public.user_sanctions from anon, authenticated;
grant select on public.user_sanctions to authenticated;

drop policy if exists user_sanctions_self_read on public.user_sanctions;
create policy user_sanctions_self_read on public.user_sanctions for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists user_sanctions_staff_read on public.user_sanctions;
create policy user_sanctions_staff_read on public.user_sanctions for select to authenticated
  using (public.is_moderator());

-- Les écritures passent uniquement par les RPC de modération (security definer).
-- Journalise aussi les actions des modérateurs, sans les données sensibles des demandes de retrait.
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
  if coalesce(current_setting('dofight.account_deletion', true), '') = 'on'
     or coalesce(current_setting('dofight.staff_rpc', true), '') = 'on' then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;
  if v_uid is null or not public.is_moderator(v_uid) then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;
  if tg_op in ('UPDATE', 'DELETE') then v_old := to_jsonb(old); end if;
  if tg_op in ('INSERT', 'UPDATE') then v_new := to_jsonb(new); end if;
  if tg_table_name = 'fights' then
    v_old := v_old - 'description';
    v_new := v_new - 'description';
  end if;
  if tg_table_name = 'removal_requests' then
    v_old := v_old - 'requester_email' - 'message';
    v_new := v_new - 'requester_email' - 'message';
  end if;
  v_row_id := coalesce(v_new->>'id', v_old->>'id', v_new->>'user_id', v_old->>'user_id', v_new->>'fight_id', v_old->>'fight_id');
  insert into public.admin_audit_log (admin_id, action, table_name, row_id, details)
  values (v_uid, tg_op, tg_table_name, v_row_id, jsonb_build_object('old', v_old, 'new', v_new));
  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$$;
revoke all on function public.log_admin_change() from public, anon, authenticated;

create or replace function public.moderate_warn_user(p_user_id uuid, p_reason text)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_reason text := btrim(coalesce(p_reason, ''));
  v_id uuid;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.is_moderator(v_uid) then raise exception 'FORBIDDEN'; end if;
  if p_user_id is null then raise exception 'INVALID_USER'; end if;
  if p_user_id = v_uid then raise exception 'SELF_MODERATION'; end if;
  if char_length(v_reason) < 3 or char_length(v_reason) > 500 then raise exception 'INVALID_REASON'; end if;
  if not exists (select 1 from auth.users where id = p_user_id) then raise exception 'NOT_FOUND'; end if;
  if (
    exists (select 1 from public.admin_users where id = p_user_id)
    or exists (select 1 from public.moderator_users where id = p_user_id)
  ) and not public.is_admin(v_uid) then
    raise exception 'FORBIDDEN';
  end if;
  perform set_config('dofight.staff_rpc', 'on', true);
  insert into public.user_sanctions (user_id, kind, reason, issued_by)
  values (p_user_id, 'warning', v_reason, v_uid)
  returning id into v_id;
  insert into public.admin_audit_log (admin_id, action, table_name, row_id, details)
  values (
    v_uid,
    'MODERATE_WARNING',
    'user_sanctions',
    v_id::text,
    jsonb_build_object('user_id', p_user_id, 'reason', v_reason)
  );
  perform set_config('dofight.staff_rpc', 'off', true);
  return v_id;
exception when others then
  perform set_config('dofight.staff_rpc', 'off', true);
  raise;
end;
$$;

create or replace function public.moderate_suspend_user(p_user_id uuid, p_reason text, p_days integer)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_reason text := btrim(coalesce(p_reason, ''));
  v_expires timestamptz;
  v_existing timestamptz;
  v_has_ban boolean;
  v_id uuid;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.is_moderator(v_uid) then raise exception 'FORBIDDEN'; end if;
  if p_user_id is null then raise exception 'INVALID_USER'; end if;
  if p_user_id = v_uid then raise exception 'SELF_MODERATION'; end if;
  if char_length(v_reason) < 3 or char_length(v_reason) > 500 then raise exception 'INVALID_REASON'; end if;
  if p_days is null or p_days < 1 or p_days > 365 then raise exception 'INVALID_DURATION'; end if;
  if not exists (select 1 from auth.users where id = p_user_id) then raise exception 'NOT_FOUND'; end if;
  if (
    exists (select 1 from public.admin_users where id = p_user_id)
    or exists (select 1 from public.moderator_users where id = p_user_id)
  ) and not public.is_admin(v_uid) then
    raise exception 'FORBIDDEN';
  end if;
  select true, expires_at into v_has_ban, v_existing
  from public.banned_users
  where user_id = p_user_id
  limit 1;
  if coalesce(v_has_ban, false) and v_existing is null and not public.is_admin(v_uid) then
    raise exception 'FORBIDDEN';
  end if;
  v_expires := now() + make_interval(days => p_days);
  perform set_config('dofight.staff_rpc', 'on', true);
  insert into public.banned_users (user_id, reason, banned_by, created_at, expires_at)
  values (p_user_id, v_reason, v_uid, now(), v_expires)
  on conflict (user_id) do update
    set reason = excluded.reason,
        banned_by = excluded.banned_by,
        created_at = now(),
        expires_at = excluded.expires_at;
  insert into public.user_sanctions (user_id, kind, reason, issued_by, expires_at)
  values (p_user_id, 'suspension', v_reason, v_uid, v_expires)
  returning id into v_id;
  insert into public.admin_audit_log (admin_id, action, table_name, row_id, details)
  values (
    v_uid,
    'MODERATE_SUSPEND',
    'user_sanctions',
    v_id::text,
    jsonb_build_object('user_id', p_user_id, 'reason', v_reason, 'expires_at', v_expires)
  );
  perform set_config('dofight.staff_rpc', 'off', true);
  return v_id;
exception when others then
  perform set_config('dofight.staff_rpc', 'off', true);
  raise;
end;
$$;

create or replace function public.moderate_ban_user(p_user_id uuid, p_reason text)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_reason text := btrim(coalesce(p_reason, ''));
  v_id uuid;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.is_admin(v_uid) then raise exception 'FORBIDDEN'; end if;
  if p_user_id is null then raise exception 'INVALID_USER'; end if;
  if p_user_id = v_uid then raise exception 'SELF_MODERATION'; end if;
  if char_length(v_reason) < 3 or char_length(v_reason) > 500 then raise exception 'INVALID_REASON'; end if;
  if not exists (select 1 from auth.users where id = p_user_id) then raise exception 'NOT_FOUND'; end if;
  perform set_config('dofight.staff_rpc', 'on', true);
  insert into public.banned_users (user_id, reason, banned_by, created_at, expires_at)
  values (p_user_id, v_reason, v_uid, now(), null)
  on conflict (user_id) do update
    set reason = excluded.reason,
        banned_by = excluded.banned_by,
        created_at = now(),
        expires_at = null;
  insert into public.user_sanctions (user_id, kind, reason, issued_by, expires_at)
  values (p_user_id, 'suspension', v_reason, v_uid, null)
  returning id into v_id;
  insert into public.admin_audit_log (admin_id, action, table_name, row_id, details)
  values (
    v_uid,
    'BAN_USER',
    'user_sanctions',
    v_id::text,
    jsonb_build_object('user_id', p_user_id, 'reason', v_reason, 'permanent', true)
  );
  perform set_config('dofight.staff_rpc', 'off', true);
  return v_id;
exception when others then
  perform set_config('dofight.staff_rpc', 'off', true);
  raise;
end;
$$;

create or replace function public.moderate_lift_user(p_user_id uuid, p_reason text default '')
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_reason text := btrim(coalesce(p_reason, ''));
  v_expires timestamptz;
  v_has_ban boolean;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.is_moderator(v_uid) then raise exception 'FORBIDDEN'; end if;
  if p_user_id is null then raise exception 'INVALID_USER'; end if;
  if char_length(v_reason) > 500 then raise exception 'INVALID_REASON'; end if;
  select true, expires_at into v_has_ban, v_expires
  from public.banned_users
  where user_id = p_user_id
  limit 1;
  if not coalesce(v_has_ban, false) then raise exception 'NOT_SUSPENDED'; end if;
  if v_expires is null and not public.is_admin(v_uid) then raise exception 'FORBIDDEN'; end if;
  perform set_config('dofight.staff_rpc', 'on', true);
  delete from public.banned_users where user_id = p_user_id;
  update public.user_sanctions
    set lifted_at = now(), lifted_by = v_uid, lift_reason = v_reason
    where user_id = p_user_id and kind = 'suspension' and lifted_at is null;
  insert into public.admin_audit_log (admin_id, action, table_name, row_id, details)
  values (
    v_uid,
    'MODERATE_LIFT',
    'user_sanctions',
    p_user_id::text,
    jsonb_build_object('user_id', p_user_id, 'reason', v_reason)
  );
  perform set_config('dofight.staff_rpc', 'off', true);
exception when others then
  perform set_config('dofight.staff_rpc', 'off', true);
  raise;
end;
$$;

revoke all on function public.moderate_warn_user(uuid, text), public.moderate_suspend_user(uuid, text, integer), public.moderate_ban_user(uuid, text), public.moderate_lift_user(uuid, text) from public, anon, authenticated;
grant execute on function public.moderate_warn_user(uuid, text), public.moderate_suspend_user(uuid, text, integer), public.moderate_ban_user(uuid, text), public.moderate_lift_user(uuid, text) to authenticated;

-- 3. Signalements étendus à toutes les cibles publiques / contributions.
alter table public.fight_reports add column if not exists target_type text;
alter table public.fight_reports add column if not exists target_id text;
alter table public.fight_reports add column if not exists target_label text;
update public.fight_reports
set target_type = coalesce(nullif(target_type, ''), 'fight'),
    target_id = coalesce(nullif(target_id, ''), fight_id),
    target_label = coalesce(target_label, '')
where target_type is null or target_id is null or target_label is null;
alter table public.fight_reports alter column target_type set default 'fight';
alter table public.fight_reports alter column target_type set not null;
alter table public.fight_reports alter column target_id set not null;
alter table public.fight_reports alter column target_label set default '';
alter table public.fight_reports alter column target_label set not null;
alter table public.fight_reports alter column fight_id drop not null;

alter table public.fight_reports drop constraint if exists fight_reports_target_type_check;
alter table public.fight_reports add constraint fight_reports_target_type_check
  check (target_type in ('fight', 'screenshot', 'profile', 'guide_entry', 'timestamp', 'record'));
alter table public.fight_reports drop constraint if exists fight_reports_target_id_check;
alter table public.fight_reports add constraint fight_reports_target_id_check
  check (char_length(btrim(target_id)) between 1 and 200);
alter table public.fight_reports drop constraint if exists fight_reports_target_label_check;
alter table public.fight_reports add constraint fight_reports_target_label_check
  check (char_length(target_label) <= 200);

alter table public.fight_reports drop constraint if exists fight_reports_reasons_check;
alter table public.fight_reports add constraint fight_reports_reasons_check check (
  cardinality(reasons) between 1 and 13
  and reasons <@ array[
    'erreur_donnees', 'hors_sujet', 'contenu_inapproprie', 'spam', 'harcelement', 'contenu_illegal',
    'usurpation', 'vie_privee', 'droits_auteur', 'lien_dangereux', 'contenu_obsolete', 'record_conteste', 'autre'
  ]::text[]
);

alter table public.fight_reports drop constraint if exists fight_reports_fight_id_reporter_id_key;
create unique index if not exists fight_reports_target_reporter_idx
  on public.fight_reports (target_type, target_id, reporter_id);
create index if not exists fight_reports_target_idx
  on public.fight_reports (target_type, target_id);

create or replace function public.prepare_fight_report()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_label text := btrim(coalesce(new.target_label, ''));
  v_fight text;
  v_published boolean;
  v_uuid uuid;
begin
  if new.reporter_id is distinct from auth.uid() then raise exception 'FORBIDDEN'; end if;
  new.target_type := coalesce(nullif(btrim(new.target_type), ''), 'fight');
  new.target_id := coalesce(
    nullif(btrim(new.target_id), ''),
    case when new.target_type in ('fight', 'record') then new.fight_id else null end
  );
  if new.target_id is null or char_length(new.target_id) < 1 or char_length(new.target_id) > 200 then
    raise exception 'INVALID_TARGET';
  end if;
  if new.target_type in ('fight', 'record') then
    select id, published into v_fight, v_published from public.fights where id = new.target_id;
    if not found then raise exception 'TARGET_NOT_FOUND'; end if;
    if not v_published then raise exception 'TARGET_NOT_FOUND' using errcode = '42501'; end if;
    new.fight_id := v_fight;
    if v_label = '' then v_label := case when new.target_type = 'record' then 'Record ou performance' else 'Combat' end; end if;
  elsif new.target_type in ('screenshot', 'guide_entry', 'timestamp', 'profile') then
    if new.target_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'INVALID_TARGET';
    end if;
    v_uuid := new.target_id::uuid;
    if new.target_type = 'screenshot' then
      select fight_id into v_fight from public.fight_screenshots where id = v_uuid;
      if not found then raise exception 'TARGET_NOT_FOUND'; end if;
      new.fight_id := v_fight;
      if v_label = '' then v_label := 'Capture d’écran'; end if;
    elsif new.target_type = 'timestamp' then
      select fight_id into v_fight from public.fight_timestamps where id = v_uuid;
      if not found then raise exception 'TARGET_NOT_FOUND'; end if;
      new.fight_id := v_fight;
      if v_label = '' then v_label := 'Timecode'; end if;
    elsif new.target_type = 'guide_entry' then
      if not exists (select 1 from public.guide_entries where id = v_uuid) then raise exception 'TARGET_NOT_FOUND'; end if;
      new.fight_id := null;
      if v_label = '' then v_label := 'Contribution de guide'; end if;
    else
      if not exists (select 1 from public.profiles where id = v_uuid) then raise exception 'TARGET_NOT_FOUND'; end if;
      new.fight_id := null;
      if v_label = '' then v_label := 'Profil'; end if;
    end if;
  else
    raise exception 'INVALID_TARGET';
  end if;
  new.target_label := left(v_label, 200);
  return new;
end;
$$;
revoke all on function public.prepare_fight_report() from public, anon, authenticated;
drop trigger if exists fight_reports_prepare on public.fight_reports;
create trigger fight_reports_prepare before insert on public.fight_reports
  for each row execute function public.prepare_fight_report();

drop policy if exists report_insert_own on public.fight_reports;
create policy report_insert_own on public.fight_reports for insert to authenticated
  with check (reporter_id = (select auth.uid()));
drop policy if exists report_admin_read on public.fight_reports;
create policy report_admin_read on public.fight_reports for select to authenticated using (public.is_moderator());
drop policy if exists report_admin_update on public.fight_reports;
create policy report_admin_update on public.fight_reports for update to authenticated
  using (public.is_moderator()) with check (public.is_moderator());

-- 4. Permissions de modération sur les contenus (combats, guides, timecodes, captures).
drop policy if exists moderator_fights_read on public.fights;
create policy moderator_fights_read on public.fights for select to authenticated using (public.is_moderator());

create or replace function public.moderate_fight(p_fight_id text, p_published boolean, p_reason text default '')
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_reason text := btrim(coalesce(p_reason, ''));
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.is_moderator(v_uid) then raise exception 'FORBIDDEN'; end if;
  if p_published is null then raise exception 'INVALID_STATE'; end if;
  if char_length(v_reason) > 500 then raise exception 'INVALID_REASON'; end if;
  perform set_config('dofight.staff_rpc', 'on', true);
  update public.fights set published = p_published where id = p_fight_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  insert into public.admin_audit_log (admin_id, action, table_name, row_id, details)
  values (
    v_uid,
    case when p_published then 'MODERATE_RESTORE' else 'MODERATE_HIDE' end,
    'fights',
    p_fight_id,
    jsonb_build_object('published', p_published, 'reason', v_reason)
  );
  perform set_config('dofight.staff_rpc', 'off', true);
exception when others then
  perform set_config('dofight.staff_rpc', 'off', true);
  raise;
end;
$$;
revoke all on function public.moderate_fight(text, boolean, text) from public, anon, authenticated;
grant execute on function public.moderate_fight(text, boolean, text) to authenticated;

drop policy if exists guide_entries_delete_own on public.guide_entries;
create policy guide_entries_delete_own on public.guide_entries for delete to authenticated
  using (author_id = (select auth.uid()) or public.is_moderator());

drop policy if exists fight_timestamps_owner_read on public.fight_timestamps;
create policy fight_timestamps_owner_read on public.fight_timestamps for select to authenticated
  using (
    author_id = (select auth.uid())
    or exists (
      select 1 from public.fights f
      where f.id = fight_id and (f.author_id = (select auth.uid()) or public.is_moderator())
    )
  );
drop policy if exists fight_timestamps_delete_fight_owner on public.fight_timestamps;
create policy fight_timestamps_delete_fight_owner on public.fight_timestamps for delete to authenticated
  using (exists (
    select 1 from public.fights f
    where f.id = fight_id and (f.author_id = (select auth.uid()) or public.is_moderator())
  ));

create or replace function public.moderate_capture(p_fight text, p_capture uuid, p_reason text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  path text;
  v_uid uuid := auth.uid();
  v_reason text := btrim(coalesce(p_reason, ''));
begin
  if v_uid is null or public.is_moderator(v_uid) is not true then raise exception 'FORBIDDEN'; end if;
  if char_length(v_reason) < 1 or char_length(v_reason) > 300 then raise exception 'INVALID_REASON'; end if;
  perform set_config('dofight.staff_rpc', 'on', true);
  update public.fights set revision = gen_random_uuid() where id = p_fight;
  delete from public.fight_screenshots where fight_id = p_fight and id = p_capture returning storage_path into path;
  if not found then raise exception 'NOT_FOUND'; end if;
  insert into public.capture_moderation values (p_capture, p_fight, v_uid, v_reason, now());
  insert into public.admin_audit_log (admin_id, action, table_name, row_id, details)
  values (
    v_uid,
    'MODERATE_CAPTURE',
    'fight_screenshots',
    p_capture::text,
    jsonb_build_object('fight_id', p_fight, 'reason', v_reason)
  );
  perform set_config('dofight.staff_rpc', 'off', true);
  return path;
exception when others then
  perform set_config('dofight.staff_rpc', 'off', true);
  raise;
end;
$$;
revoke all on function public.moderate_capture(text, uuid, text) from public, anon, authenticated;
grant execute on function public.moderate_capture(text, uuid, text) to authenticated;

-- 5. Demandes de retrait de contenu sans compte.
create table if not exists public.removal_requests (
  id uuid primary key default gen_random_uuid(),
  requester_name text not null check (char_length(btrim(requester_name)) between 2 and 80),
  requester_email text not null check (
    char_length(requester_email) between 5 and 254
    and requester_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  ),
  target_type text not null check (target_type in ('fight', 'screenshot', 'profile', 'guide_entry', 'timestamp', 'record', 'other')),
  target_url text not null default '' check (char_length(target_url) <= 500),
  target_label text not null default '' check (char_length(target_label) <= 200),
  message text not null check (char_length(btrim(message)) between 20 and 2000),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  handled_at timestamptz,
  handled_by uuid references auth.users(id) on delete set null,
  handling_note text not null default '' check (char_length(handling_note) <= 1000)
);
create index if not exists removal_requests_status_idx on public.removal_requests (status, created_at desc);
alter table public.removal_requests enable row level security;
revoke all on public.removal_requests from anon, authenticated;
grant select, update on public.removal_requests to authenticated;

drop policy if exists removal_requests_staff_read on public.removal_requests;
create policy removal_requests_staff_read on public.removal_requests for select to authenticated
  using (public.is_moderator());
drop policy if exists removal_requests_staff_update on public.removal_requests;
create policy removal_requests_staff_update on public.removal_requests for update to authenticated
  using (public.is_moderator()) with check (public.is_moderator());

drop trigger if exists audit_removal_requests on public.removal_requests;
create trigger audit_removal_requests after insert or update or delete on public.removal_requests
  for each row execute function public.log_admin_change();

create or replace function public.submit_removal_request(
  p_requester_name text,
  p_requester_email text,
  p_target_type text,
  p_target_url text default '',
  p_target_label text default '',
  p_message text default ''
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := btrim(coalesce(p_requester_name, ''));
  v_email text := lower(btrim(coalesce(p_requester_email, '')));
  v_type text := btrim(coalesce(p_target_type, ''));
  v_url text := btrim(coalesce(p_target_url, ''));
  v_label text := btrim(coalesce(p_target_label, ''));
  v_message text := btrim(coalesce(p_message, ''));
  v_id uuid;
begin
  if char_length(v_name) < 2 or char_length(v_name) > 80 then raise exception 'INVALID_NAME'; end if;
  if char_length(v_email) < 5 or char_length(v_email) > 254
     or v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'INVALID_EMAIL';
  end if;
  if v_type not in ('fight', 'screenshot', 'profile', 'guide_entry', 'timestamp', 'record', 'other') then
    raise exception 'INVALID_TARGET';
  end if;
  if char_length(v_url) > 500 or char_length(v_label) > 200 then raise exception 'INVALID_TARGET'; end if;
  if v_url <> '' and v_url !~* '^https?://' then raise exception 'INVALID_URL'; end if;
  if char_length(v_message) < 20 or char_length(v_message) > 2000 then raise exception 'INVALID_MESSAGE'; end if;
  if (
    select count(*) from public.removal_requests
    where lower(requester_email) = v_email and created_at > now() - interval '24 hours'
  ) >= 5 then
    raise exception 'RATE_DAILY';
  end if;
  insert into public.removal_requests (requester_name, requester_email, target_type, target_url, target_label, message)
  values (v_name, v_email, v_type, v_url, v_label, v_message)
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.submit_removal_request(text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.submit_removal_request(text, text, text, text, text, text) to anon, authenticated;

-- 6. CGU versionnées : acceptation indépendante de l'existence du profil public.
create table if not exists public.terms_acceptances (
  user_id uuid primary key references auth.users(id) on delete cascade,
  version text not null check (version ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  accepted_at timestamptz not null default now()
);
alter table public.terms_acceptances enable row level security;
revoke all on public.terms_acceptances from anon, authenticated;
grant select on public.terms_acceptances to authenticated;

drop policy if exists terms_acceptances_self_read on public.terms_acceptances;
create policy terms_acceptances_self_read on public.terms_acceptances for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.accept_terms(p_version text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_version text := btrim(coalesce(p_version, ''));
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if v_version !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception 'INVALID_VERSION'; end if;
  insert into public.terms_acceptances (user_id, version, accepted_at)
  values (v_uid, v_version, now())
  on conflict (user_id) do update
    set version = excluded.version,
        accepted_at = now();
  return true;
end;
$$;
revoke all on function public.accept_terms(text) from public, anon, authenticated;
grant execute on function public.accept_terms(text) to authenticated;

-- Les comptes existants ont accepté les conditions en vigueur avant leur versionnement.
insert into public.terms_acceptances (user_id, version, accepted_at)
select id, '2026-12-22', now() from public.profiles
on conflict (user_id) do nothing;

-- 7. Liste des comptes pour l'équipe de modération, avec bannissement effectif.
create or replace function public.admin_list_users()
returns table (
  id uuid,
  display_name text,
  avatar_url text,
  created_at timestamptz,
  publications bigint,
  banned boolean,
  ban_reason text,
  admin boolean
)
language plpgsql
stable
security definer
set search_path = public, auth
as $$
begin
  if not public.is_moderator() then raise exception 'FORBIDDEN'; end if;
  return query
    select u.id,
      p.display_name,
      p.avatar_url,
      u.created_at,
      (select count(*) from public.fights f where f.author_id = u.id)::bigint,
      public.is_banned(u.id),
      (
        select b.reason from public.banned_users b
        where b.user_id = u.id and (b.expires_at is null or b.expires_at > now())
        order by b.created_at desc
        limit 1
      ),
      exists (select 1 from public.admin_users a where a.id = u.id)
    from auth.users u
    left join public.profiles p on p.id = u.id
    order by u.created_at desc;
end;
$$;
comment on function public.admin_list_users() is 'Comptes Dofight pour la modération, avec avatar Discord, sans adresse e-mail.';
revoke all on function public.admin_list_users() from public, anon;
grant execute on function public.admin_list_users() to authenticated;

-- 8. Purge quotidienne : journaux, sanctions expirées, demandes traitées et budgets.
create or replace function public.delete_expired_admin_audit_log()
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.admin_audit_log where created_at < now() - interval '12 months';
  delete from public.capture_moderation where removed_at < now() - interval '12 months';
  delete from public.write_budget where started < now() - interval '24 hours';
  delete from public.banned_users where expires_at is not null and expires_at <= now();
  delete from public.user_sanctions
    where (kind = 'warning' and issued_at < now() - interval '12 months')
       or (kind = 'suspension'
           and (lifted_at is not null or expires_at is not null)
           and coalesce(lifted_at, expires_at) < now() - interval '12 months');
  delete from public.removal_requests
    where created_at < now() - interval '12 months'
       or (status <> 'open' and coalesce(handled_at, created_at) < now() - interval '6 months');
$$;
revoke all on function public.delete_expired_admin_audit_log() from public, anon, authenticated;

commit;
