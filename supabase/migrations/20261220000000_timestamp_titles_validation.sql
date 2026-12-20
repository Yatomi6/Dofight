begin;

-- 1. Timecodes structurés par titre et validation par l'auteur du combat.
alter table public.fight_timestamps add column if not exists title text;
alter table public.fight_timestamps add column if not exists status text not null default 'pending';
alter table public.fight_timestamps add column if not exists approved_at timestamptz;
alter table public.fight_timestamps add column if not exists approved_by uuid references auth.users(id) on delete set null;

update public.fight_timestamps
set title = 'Repères'
where title is null or btrim(title) = '';

alter table public.fight_timestamps alter column title set default 'Repères';
alter table public.fight_timestamps alter column title set not null;
alter table public.fight_timestamps drop constraint if exists fight_timestamps_title_check;
alter table public.fight_timestamps add constraint fight_timestamps_title_check
  check (char_length(btrim(title)) between 1 and 60);
alter table public.fight_timestamps drop constraint if exists fight_timestamps_status_check;
alter table public.fight_timestamps add constraint fight_timestamps_status_check
  check (status in ('pending', 'approved'));

update public.fight_timestamps t
set status = 'approved',
    approved_at = coalesce(t.approved_at, t.created_at),
    approved_by = coalesce(t.approved_by, f.author_id)
from public.fights f
where f.id = t.fight_id
  and t.author_id = f.author_id
  and (t.status <> 'approved' or t.approved_at is null or t.approved_by is null);

-- 2. Droits et RLS : lecture publique des timecodes validés ; l'auteur (et un admin) voit et valide les propositions.
revoke all on public.fight_timestamps from anon, authenticated;
grant select on public.fight_timestamps to anon, authenticated;
grant insert, update, delete on public.fight_timestamps to authenticated;

drop policy if exists fight_timestamps_public_read on public.fight_timestamps;
create policy fight_timestamps_public_read on public.fight_timestamps for select to anon, authenticated
  using (
    (status = 'approved' and exists (select 1 from public.fights f where f.id = fight_id and f.published))
    or (
      (select auth.uid()) is not null
      and (
        author_id = (select auth.uid())
        or exists (
          select 1 from public.fights f
          where f.id = fight_id and (f.author_id = (select auth.uid()) or public.is_admin())
        )
      )
    )
  );

drop policy if exists fight_timestamps_insert_own on public.fight_timestamps;
create policy fight_timestamps_insert_own on public.fight_timestamps for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and exists (select 1 from public.fights f where f.id = fight_id and f.published)
    and (
      status = 'pending'
      or exists (
        select 1 from public.fights f
        where f.id = fight_id and (f.author_id = (select auth.uid()) or public.is_admin())
      )
    )
  );

drop policy if exists fight_timestamps_update_fight_owner on public.fight_timestamps;
create policy fight_timestamps_update_fight_owner on public.fight_timestamps for update to authenticated
  using (exists (
    select 1 from public.fights f
    where f.id = fight_id and (f.author_id = (select auth.uid()) or public.is_admin())
  ))
  with check (exists (
    select 1 from public.fights f
    where f.id = fight_id and (f.author_id = (select auth.uid()) or public.is_admin())
  ));

drop policy if exists fight_timestamps_delete_own on public.fight_timestamps;
create policy fight_timestamps_delete_own on public.fight_timestamps for delete to authenticated
  using (author_id = (select auth.uid()) and status = 'pending');

drop policy if exists fight_timestamps_delete_admin on public.fight_timestamps;
drop policy if exists fight_timestamps_delete_fight_owner on public.fight_timestamps;
create policy fight_timestamps_delete_fight_owner on public.fight_timestamps for delete to authenticated
  using (exists (
    select 1 from public.fights f
    where f.id = fight_id and (f.author_id = (select auth.uid()) or public.is_admin())
  ));

commit;
