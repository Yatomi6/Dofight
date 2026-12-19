begin;

-- Liste des comptes pour l'administration : l'adresse e-mail n'est plus exposée ni utilisée par l'application.
drop function if exists public.admin_list_users();

create function public.admin_list_users()
returns table (
  id uuid,
  display_name text,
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
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  return query
    select u.id,
      p.display_name,
      u.created_at,
      (select count(*) from public.fights f where f.author_id = u.id)::bigint,
      exists (select 1 from public.banned_users b where b.user_id = u.id),
      (select b.reason from public.banned_users b where b.user_id = u.id limit 1),
      exists (select 1 from public.admin_users a where a.id = u.id)
    from auth.users u
    left join public.profiles p on p.id = u.id
    order by u.created_at desc;
end;
$$;

comment on function public.admin_list_users() is 'Comptes Dofight pour l’administration, sans adresse e-mail.';

revoke all on function public.admin_list_users() from public, anon;
grant execute on function public.admin_list_users() to authenticated;

commit;
