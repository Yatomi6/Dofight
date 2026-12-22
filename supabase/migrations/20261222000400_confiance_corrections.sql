begin;

-- 1. Journal d'audit : les demandes de retrait ne recopient aucune donnée personnelle
--    (nom, e-mail, lien, message, note interne) ni les champs de traitement sensibles.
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
    v_old := v_old - 'requester_name' - 'requester_email' - 'target_url' - 'message' - 'handling_note';
    v_new := v_new - 'requester_name' - 'requester_email' - 'target_url' - 'message' - 'handling_note';
  end if;
  v_row_id := coalesce(v_new->>'id', v_old->>'id', v_new->>'user_id', v_old->>'user_id', v_new->>'fight_id', v_old->>'fight_id');
  insert into public.admin_audit_log (admin_id, action, table_name, row_id, details)
  values (v_uid, tg_op, tg_table_name, v_row_id, jsonb_build_object('old', v_old, 'new', v_new));
  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$$;
revoke all on function public.log_admin_change() from public, anon, authenticated;

-- 2. Levée de sanction : un modérateur ne peut pas lever la sanction d'un membre de
--    l'équipe (admin ou modérateur) ni une sanction prononcée par un administrateur.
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
  v_issuer uuid;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.is_moderator(v_uid) then raise exception 'FORBIDDEN'; end if;
  if p_user_id is null then raise exception 'INVALID_USER'; end if;
  if char_length(v_reason) > 500 then raise exception 'INVALID_REASON'; end if;
  if not public.is_admin(v_uid) then
    if exists (select 1 from public.admin_users where id = p_user_id)
       or exists (select 1 from public.moderator_users where id = p_user_id)
       or exists (
         select 1 from public.user_sanctions
         where user_id = p_user_id
           and kind = 'suspension'
           and lifted_at is null
           and issued_by in (select id from public.admin_users)
       ) then
      raise exception 'FORBIDDEN';
    end if;
  end if;
  select true, expires_at into v_has_ban, v_expires
  from public.banned_users
  where user_id = p_user_id
  limit 1;
  if not coalesce(v_has_ban, false) then raise exception 'NOT_SUSPENDED'; end if;
  if v_expires is null and not public.is_admin(v_uid) then raise exception 'FORBIDDEN'; end if;
  select issued_by into v_issuer
  from public.user_sanctions
  where user_id = p_user_id and kind = 'suspension' and lifted_at is null
  order by issued_at desc
  limit 1;
  if v_issuer is not null and exists (select 1 from public.admin_users where id = v_issuer) and not public.is_admin(v_uid) then
    raise exception 'FORBIDDEN';
  end if;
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
revoke all on function public.moderate_lift_user(uuid, text) from public, anon, authenticated;
grant execute on function public.moderate_lift_user(uuid, text) to authenticated;

-- 3. Rôle courant calculé en base (source de vérité unique pour le serveur).
create or replace function public.current_staff_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
    when auth.uid() is null then null
    when public.is_admin(auth.uid()) then 'admin'
    when public.is_moderator(auth.uid()) then 'moderator'
    else null
  end;
$$;
revoke all on function public.current_staff_role() from public, anon, authenticated;
grant execute on function public.current_staff_role() to authenticated;

-- 4. Liste des comptes : expose le statut modérateur (sans e-mail).
drop function if exists public.admin_list_users();
create function public.admin_list_users()
returns table (
  id uuid,
  display_name text,
  avatar_url text,
  created_at timestamptz,
  publications bigint,
  banned boolean,
  ban_reason text,
  admin boolean,
  moderator boolean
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
      exists (select 1 from public.admin_users a where a.id = u.id),
      exists (select 1 from public.moderator_users m where m.id = u.id)
    from auth.users u
    left join public.profiles p on p.id = u.id
    order by u.created_at desc;
end;
$$;
comment on function public.admin_list_users() is 'Comptes Dofight pour la modération, avec avatar Discord, rôles et bannissement effectif, sans adresse e-mail.';
revoke all on function public.admin_list_users() from public, anon;
grant execute on function public.admin_list_users() to authenticated;

-- 5. Modération d'un profil signalé : efface bio, liens, avatar et anonymise le pseudo.
--    Un pseudo neutre unique par compte reste lisible ; le compte peut le modifier ensuite.
create or replace function public.fill_profile_avatar()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_avatar text;
begin
  if coalesce(current_setting('dofight.moderate_profile', true), '') = 'on' then
    new.avatar_url := null;
    return new;
  end if;
  select public.discord_avatar_url(u.raw_user_meta_data)
  into v_avatar
  from auth.users u
  where u.id = new.id;
  new.avatar_url := v_avatar;
  return new;
end;
$$;
revoke all on function public.fill_profile_avatar() from public, anon, authenticated;

create or replace function public.moderate_profile(p_user_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_reason text := btrim(coalesce(p_reason, ''));
  v_previous_name text;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.is_moderator(v_uid) then raise exception 'FORBIDDEN'; end if;
  if p_user_id is null then raise exception 'INVALID_USER'; end if;
  if p_user_id = v_uid then raise exception 'SELF_MODERATION'; end if;
  if char_length(v_reason) < 3 or char_length(v_reason) > 500 then raise exception 'INVALID_REASON'; end if;
  select display_name into v_previous_name from public.profiles where id = p_user_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  perform set_config('dofight.staff_rpc', 'on', true);
  perform set_config('dofight.moderate_profile', 'on', true);
  update public.profiles
  set bio = '',
      links = '[]'::jsonb,
      avatar_url = null,
      display_name = 'Compte modéré ' || left(p_user_id::text, 8)
  where id = p_user_id;
  perform set_config('dofight.moderate_profile', 'off', true);
  insert into public.admin_audit_log (admin_id, action, table_name, row_id, details)
  values (
    v_uid,
    'MODERATE_PROFILE',
    'profiles',
    p_user_id::text,
    jsonb_build_object('user_id', p_user_id, 'reason', v_reason, 'previous_name', coalesce(v_previous_name, ''), 'fields_cleared', jsonb_build_array('bio', 'links', 'avatar_url', 'display_name'))
  );
  perform set_config('dofight.staff_rpc', 'off', true);
exception when others then
  perform set_config('dofight.moderate_profile', 'off', true);
  perform set_config('dofight.staff_rpc', 'off', true);
  raise;
end;
$$;
revoke all on function public.moderate_profile(uuid, text) from public, anon, authenticated;
grant execute on function public.moderate_profile(uuid, text) to authenticated;

commit;
