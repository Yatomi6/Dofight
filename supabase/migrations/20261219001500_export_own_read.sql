begin;

-- Permettre à un auteur de lire les détails de ses propres publications (y compris masquées) pour l'édition et l'export.
create policy own_participants_read on public.fight_participants for select to authenticated
  using (exists (select 1 from public.fights f where f.id = fight_id and f.author_id = (select auth.uid())));
create policy own_achievements_read on public.fight_achievements for select to authenticated
  using (exists (select 1 from public.fights f where f.id = fight_id and f.author_id = (select auth.uid())));

commit;
