begin;

-- Publications des joueurs : insertion réservée à l'auteur connecté, suppression de ses propres publications.
grant select (author_id) on public.fights to authenticated;
grant insert (id, encounter_id, author_id, turns, description, published) on public.fights to authenticated;
grant delete on public.fights to authenticated;

create policy own_fights_insert on public.fights for insert to authenticated
  with check (author_id = (select auth.uid()));
create policy own_fights_delete on public.fights for delete to authenticated
  using (author_id = (select auth.uid()));

grant insert (fight_id, position, class_id) on public.fight_participants to authenticated;
create policy own_participants_insert on public.fight_participants for insert to authenticated
  with check (exists (select 1 from public.fights f where f.id = fight_id and f.author_id = (select auth.uid())));

grant insert (fight_id, achievement_id, encounter_id) on public.fight_achievements to authenticated;
create policy own_achievements_insert on public.fight_achievements for insert to authenticated
  with check (exists (select 1 from public.fights f where f.id = fight_id and f.author_id = (select auth.uid())));

commit;
