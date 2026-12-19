begin;

-- La vue fight_catalogue lit duration_minutes et les publications l'écrivent.
grant select (duration_minutes) on public.fights to anon, authenticated;
grant insert (duration_minutes) on public.fights to authenticated;

commit;
