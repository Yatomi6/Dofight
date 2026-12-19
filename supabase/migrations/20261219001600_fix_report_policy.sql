begin;

-- La vérification du bannissement est faite par le trigger limit_fight_reports (security definer).
drop policy if exists report_insert_own on public.fight_reports;
create policy report_insert_own on public.fight_reports for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and exists (select 1 from public.fights f where f.id = fight_id and f.published)
  );

commit;
