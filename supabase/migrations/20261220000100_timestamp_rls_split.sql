begin;

-- Sépare la lecture publique (sans appel à is_admin, interdit pour anon)
-- de la lecture de gestion (contributeur pour ses propositions, auteur du combat ou admin).
drop policy if exists fight_timestamps_public_read on public.fight_timestamps;
create policy fight_timestamps_public_read on public.fight_timestamps for select to anon, authenticated
  using (
    status = 'approved'
    and exists (select 1 from public.fights f where f.id = fight_id and f.published)
  );

drop policy if exists fight_timestamps_owner_read on public.fight_timestamps;
create policy fight_timestamps_owner_read on public.fight_timestamps for select to authenticated
  using (
    author_id = (select auth.uid())
    or exists (
      select 1 from public.fights f
      where f.id = fight_id and (f.author_id = (select auth.uid()) or public.is_admin())
    )
  );

commit;
