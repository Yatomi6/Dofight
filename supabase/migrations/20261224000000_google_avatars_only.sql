begin;

-- 3. Avatars Google uniquement : remplace le helper historique et la contrainte.
alter table public.profiles drop constraint if exists profiles_avatar_url_check;

create or replace function public.google_avatar_url(p_meta jsonb)
returns text
language sql
immutable
set search_path = public
as $$
  select case
    when candidate is null then null
    when char_length(candidate) between 10 and 500
      and candidate ~ '^https://lh[0-9]\.googleusercontent\.com/[^[:space:]]+$'
    then candidate
    else null
  end
  from (
    select nullif(btrim(coalesce(
      nullif(btrim(p_meta->>'avatar_url'), ''),
      nullif(btrim(p_meta->>'picture'), ''),
      ''
    )), '') as candidate
  ) values_source;
$$;
revoke all on function public.google_avatar_url(jsonb) from public, anon, authenticated;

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
  select public.google_avatar_url(u.raw_user_meta_data)
  into v_avatar
  from auth.users u
  where u.id = new.id;
  new.avatar_url := v_avatar;
  return new;
end;
$$;
revoke all on function public.fill_profile_avatar() from public, anon, authenticated;

create or replace function public.sync_profile_avatar_from_auth()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_avatar text;
begin
  v_avatar := public.google_avatar_url(new.raw_user_meta_data);
  update public.profiles
  set avatar_url = v_avatar
  where id = new.id
    and avatar_url is distinct from v_avatar;
  return new;
end;
$$;
revoke all on function public.sync_profile_avatar_from_auth() from public, anon, authenticated;

drop function if exists public.discord_avatar_url(jsonb);
update public.profiles
set avatar_url = null
where avatar_url is not null
  and avatar_url !~ '^https://lh[0-9]\.googleusercontent\.com/[^[:space:]]+$';

alter table public.profiles add constraint profiles_avatar_url_check
  check (
    avatar_url is null
    or (
      char_length(avatar_url) between 10 and 500
      and avatar_url ~ '^https://lh[0-9]\.googleusercontent\.com/[^[:space:]]+$'
    )
  );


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
comment on function public.admin_list_users() is 'Comptes Dofight pour la modération, avec avatar Google, rôles et bannissement effectif, sans adresse e-mail.';
revoke all on function public.admin_list_users() from public, anon;
grant execute on function public.admin_list_users() to authenticated;

commit;
