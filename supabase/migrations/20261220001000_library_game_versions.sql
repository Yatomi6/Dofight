begin;

-- Liste des versions du jeu utilisées par les combats publiés de la bibliothèque.
create or replace function public.get_library_game_versions()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(version order by string_to_array(version, '.')::integer[] desc, version desc), '[]'::jsonb)
  from (
    select distinct f.game_version as version
    from public.fights f
    join public.encounters e on e.id = f.encounter_id
    where f.published
      and e.kind = 'Donjon'
      and f.game_version is not null
  ) versions;
$$;
revoke all on function public.get_library_game_versions() from public;
grant execute on function public.get_library_game_versions() to anon, authenticated;

notify pgrst, 'reload schema';

commit;
