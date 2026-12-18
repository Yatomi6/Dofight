begin;

create table public.admin_users (
  id uuid primary key references auth.users(id) on delete cascade
);
alter table public.admin_users enable row level security;
revoke all on public.admin_users from anon, authenticated;
grant select on public.admin_users to authenticated;
create policy admin_self_read on public.admin_users for select to authenticated using ((select auth.uid()) = id);

-- Les autorisations sont attribuées uniquement depuis l’administration de la base.
grant insert, update, delete on public.classes, public.encounters, public.bosses, public.achievements to authenticated;
create policy classes_admin_write on public.classes for all to authenticated
  using (exists (select 1 from public.admin_users where id = (select auth.uid())))
  with check (exists (select 1 from public.admin_users where id = (select auth.uid())));
create policy encounters_admin_write on public.encounters for all to authenticated
  using (exists (select 1 from public.admin_users where id = (select auth.uid())))
  with check (exists (select 1 from public.admin_users where id = (select auth.uid())));
create policy bosses_admin_write on public.bosses for all to authenticated
  using (exists (select 1 from public.admin_users where id = (select auth.uid())))
  with check (exists (select 1 from public.admin_users where id = (select auth.uid())));
create policy achievements_admin_write on public.achievements for all to authenticated
  using (exists (select 1 from public.admin_users where id = (select auth.uid())))
  with check (exists (select 1 from public.admin_users where id = (select auth.uid())));

commit;
