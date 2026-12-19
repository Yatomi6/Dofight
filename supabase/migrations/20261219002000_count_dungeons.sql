begin;

-- Comptage total des donjons pour la pagination (utile quand l'offset demande est hors limites).
create or replace function public.count_dungeons(p_query text default '')
returns bigint
language sql
stable
security definer
set search_path = public
as $$
  with q as (select public.search_norm(btrim(coalesce(p_query, ''))) as needle)
  select count(*)::bigint
  from public.encounters e, q
  where e.kind = 'Donjon' and not e.is_demo
    and (
      q.needle = ''
      or strpos(public.search_norm(e.title), q.needle) > 0
      or exists (select 1 from public.bosses b where b.encounter_id = e.id and strpos(public.search_norm(b.name), q.needle) > 0)
    );
$$;
revoke all on function public.count_dungeons(text) from public, anon;
grant execute on function public.count_dungeons(text) to anon, authenticated;

commit;
