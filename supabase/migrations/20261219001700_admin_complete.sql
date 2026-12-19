begin;

-- Vérification admin sans paramètre : seule la personne connectée peut tester son propre statut.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admin_users where id = auth.uid());
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

drop policy if exists banned_admin_all on public.banned_users;
create policy banned_admin_all on public.banned_users for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists report_admin_read on public.fight_reports;
create policy report_admin_read on public.fight_reports for select to authenticated using (public.is_admin());
drop policy if exists report_admin_update on public.fight_reports;
create policy report_admin_update on public.fight_reports for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists report_admin_delete on public.fight_reports;
create policy report_admin_delete on public.fight_reports for delete to authenticated using (public.is_admin());

drop policy if exists audit_admin_read on public.admin_audit_log;
create policy audit_admin_read on public.admin_audit_log for select to authenticated using (public.is_admin());

drop policy if exists admin_fights_read on public.fights;
create policy admin_fights_read on public.fights for select to authenticated using (public.is_admin());
drop policy if exists admin_fights_update on public.fights;
create policy admin_fights_update on public.fights for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists admin_fights_delete on public.fights;
create policy admin_fights_delete on public.fights for delete to authenticated using (public.is_admin());

drop policy if exists profiles_admin_read on public.profiles;
create policy profiles_admin_read on public.profiles for select to authenticated using (public.is_admin());

drop policy if exists admin_users_admin_all on public.admin_users;
create policy admin_users_admin_all on public.admin_users for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Accès admin aux compositions et succès de toutes les publications (édition/modération).
drop policy if exists admin_participants_read on public.fight_participants;
create policy admin_participants_read on public.fight_participants for select to authenticated using (public.is_admin());
drop policy if exists admin_achievements_read on public.fight_achievements;
create policy admin_achievements_read on public.fight_achievements for select to authenticated using (public.is_admin());

-- La version avec paramètre reste réservée aux fonctions security definer internes.
revoke all on function public.is_admin(uuid) from public, anon, authenticated;

-- Liste complète des comptes (y compris sans profil) réservée aux administrateurs.
create or replace function public.admin_list_users()
returns table (
  id uuid,
  email text,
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
      u.email::text,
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
revoke all on function public.admin_list_users() from public, anon;
grant execute on function public.admin_list_users() to authenticated;

commit;
