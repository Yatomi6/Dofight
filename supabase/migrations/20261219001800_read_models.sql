begin;

-- Normalisation simple des accents français pour la recherche SQL (miroir de normalize() côté app).
create or replace function public.search_norm(p_value text)
returns text
language sql
immutable
as $$
  select translate(lower(coalesce(p_value, '')), 'àâäéèêëîïôöùûüç', 'aaaeeeeiioouuuc');
$$;
grant execute on function public.search_norm(text) to anon, authenticated;

-- Vue publique enrichie : identifiants et images des classes/succès, texte de recherche normalisé.
drop view if exists public.fight_catalogue;
create view public.fight_catalogue with (security_invoker = true) as
select f.id, e.title, e.kind, e.level, f.turns, f.description, e.is_demo,
  coalesce((select array_agg(c.name order by p.position) from public.fight_participants p
    join public.classes c on c.id = p.class_id where p.fight_id = f.id), '{}'::text[]) as team,
  coalesce((select array_agg(b.name order by b.name) from public.bosses b where b.encounter_id = e.id), '{}'::text[]) as bosses,
  coalesce((select array_agg(a.name order by a.name) from public.fight_achievements fa
    join public.achievements a on a.id = fa.achievement_id
    where fa.fight_id = f.id and a.encounter_id = e.id), '{}'::text[]) as achievements,
  f.created_at,
  f.duration_seconds,
  coalesce((select jsonb_agg(jsonb_build_object('class_id', c.id, 'name', c.name, 'level', p.level, 'stuff', p.stuff, 'image', c.image) order by p.position)
    from public.fight_participants p join public.classes c on c.id = p.class_id
    where p.fight_id = f.id), '[]'::jsonb) as participants,
  f.video_url,
  e.id as encounter_id,
  coalesce((select jsonb_agg(jsonb_build_object('name', b.name, 'image', b.image) order by b.name)
    from public.bosses b where b.encounter_id = e.id), '[]'::jsonb) as boss_details,
  f.author_id,
  pr.display_name as author_name,
  coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name, 'image', a.image) order by a.name)
    from public.fight_achievements fa join public.achievements a on a.id = fa.achievement_id
    where fa.fight_id = f.id and a.encounter_id = e.id), '[]'::jsonb) as achievement_details,
  public.search_norm(e.title || ' ' || coalesce((select string_agg(b.name, ' ' order by b.name)
    from public.bosses b where b.encounter_id = e.id), '')) as search_text
from public.fights f
join public.encounters e on e.id = f.encounter_id
left join public.profiles pr on pr.id = f.author_id
where f.published;

revoke all on public.fight_catalogue from anon, authenticated;
grant select on public.fight_catalogue to anon, authenticated;

-- Recherche paginée de donjons publiables (hors démo) avec leurs boss.
create or replace function public.search_dungeons(p_query text default '', p_limit integer default 20, p_offset integer default 0)
returns table (id text, title text, level smallint, is_demo boolean, bosses jsonb, total_count bigint)
language sql
stable
security definer
set search_path = public
as $$
  with q as (select public.search_norm(btrim(coalesce(p_query, ''))) as needle),
  matched as (
    select e.id, e.title, e.level, e.is_demo,
      coalesce((select jsonb_agg(jsonb_build_object('name', b.name, 'image', b.image) order by b.name)
        from public.bosses b where b.encounter_id = e.id), '[]'::jsonb) as bosses
    from public.encounters e, q
    where e.kind = 'Donjon' and not e.is_demo
      and (
        q.needle = ''
        or strpos(public.search_norm(e.title), q.needle) > 0
        or exists (select 1 from public.bosses b where b.encounter_id = e.id and strpos(public.search_norm(b.name), q.needle) > 0)
      )
  )
  select m.id, m.title, m.level, m.is_demo, m.bosses, count(*) over () as total_count
  from matched m
  order by m.title, m.id
  limit greatest(1, least(coalesce(p_limit, 20), 50))
  offset greatest(0, coalesce(p_offset, 0));
$$;
revoke all on function public.search_dungeons(text, integer, integer) from public, anon;
grant execute on function public.search_dungeons(text, integer, integer) to anon, authenticated;

-- Statistiques publiques agrégées en base (les démos sont séparées et exclues des classes).
create or replace function public.get_public_stats()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'total_fights', (select count(*) from public.fights f join public.encounters e on e.id = f.encounter_id where f.published and e.kind = 'Donjon'),
    'demo_fights', (select count(*) from public.fights f join public.encounters e on e.id = f.encounter_id where f.published and e.kind = 'Donjon' and e.is_demo),
    'real_fights', (select count(*) from public.fights f join public.encounters e on e.id = f.encounter_id where f.published and e.kind = 'Donjon' and not e.is_demo),
    'classes', coalesce((
      select jsonb_agg(jsonb_build_object('name', x.name, 'count', x.cnt) order by x.name)
      from (
        select c.name, count(distinct f.id)::bigint as cnt
        from public.fights f
        join public.encounters e on e.id = f.encounter_id
        join public.fight_participants p on p.fight_id = f.id
        join public.classes c on c.id = p.class_id
        where f.published and e.kind = 'Donjon' and not e.is_demo
        group by c.name
      ) x
    ), '[]'::jsonb)
  );
$$;
revoke all on function public.get_public_stats() from public, anon;
grant execute on function public.get_public_stats() to anon, authenticated;

-- Index de recherche et de tri.
create index if not exists encounters_kind_title_idx on public.encounters (kind, title);
create index if not exists bosses_name_idx on public.bosses (lower(name));

commit;
