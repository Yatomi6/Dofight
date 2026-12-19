begin;

-- Statistiques publiques : ajoute les boss (nom + image) des donjons les plus publiés
-- pour afficher leurs icônes devant chaque donjon.
create or replace function public.get_public_statistics()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with real_fights as (
    select f.id, f.duration_seconds, e.id as encounter_id, e.title, e.level,
      (select count(*) from public.fight_participants p where p.fight_id = f.id)::int as group_size
    from public.fights f
    join public.encounters e on e.id = f.encounter_id
    where f.published and e.kind = 'Donjon' and not e.is_demo
  ),
  by_dungeon as (
    select encounter_id, title, level,
      count(*)::int as fight_count,
      round(avg(duration_seconds))::int as avg_seconds
    from real_fights
    group by encounter_id, title, level
  ),
  by_class as (
    select c.name,
      count(distinct r.id)::int as fight_count,
      round(avg(r.duration_seconds))::int as avg_seconds
    from real_fights r
    join public.fight_participants p on p.fight_id = r.id
    join public.classes c on c.id = p.class_id
    group by c.id, c.name
  ),
  by_achievement as (
    select a.id, a.name, a.image,
      count(distinct r.id)::int as fight_count,
      round(avg(r.duration_seconds))::int as avg_seconds
    from real_fights r
    join public.fight_achievements fa on fa.fight_id = r.id
    join public.achievements a on a.id = fa.achievement_id
    group by a.id, a.name, a.image
  ),
  by_group_size as (
    select group_size,
      count(*)::int as fight_count,
      round(avg(duration_seconds))::int as avg_seconds
    from real_fights
    group by group_size
  ),
  by_level as (
    select
      case when level <= 50 then '1–50' when level <= 100 then '51–100' when level <= 150 then '101–150' else '151–200' end as level_range,
      case when level <= 50 then 1 when level <= 100 then 2 when level <= 150 then 3 else 4 end as sort_order,
      count(*)::int as fight_count,
      round(avg(duration_seconds))::int as avg_seconds
    from real_fights
    group by 1, 2
  )
  select public.get_public_stats() || jsonb_build_object(
    'avg_duration_seconds', coalesce((select round(avg(duration_seconds))::int from real_fights), 0),
    'top_dungeons', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', x.encounter_id, 'title', x.title, 'level', x.level,
        'count', x.fight_count, 'avg_duration_seconds', x.avg_seconds,
        'bosses', coalesce((
          select jsonb_agg(jsonb_build_object('name', b.name, 'image', b.image) order by b.name)
          from public.bosses b where b.encounter_id = x.encounter_id
        ), '[]'::jsonb)
      ) order by x.fight_count desc, x.title)
      from (select * from by_dungeon order by fight_count desc, title limit 10) x
    ), '[]'::jsonb),
    'durations_by_dungeon', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', x.encounter_id, 'title', x.title, 'level', x.level,
        'count', x.fight_count, 'avg_duration_seconds', x.avg_seconds,
        'bosses', coalesce((
          select jsonb_agg(jsonb_build_object('name', b.name, 'image', b.image) order by b.name)
          from public.bosses b where b.encounter_id = x.encounter_id
        ), '[]'::jsonb)
      ) order by x.avg_seconds desc, x.fight_count desc, x.title)
      from (select * from by_dungeon order by avg_seconds desc, fight_count desc, title limit 10) x
    ), '[]'::jsonb),
    'durations_by_class', coalesce((
      select jsonb_agg(jsonb_build_object(
        'name', name, 'count', fight_count, 'avg_duration_seconds', avg_seconds
      ) order by fight_count desc, name)
      from by_class
    ), '[]'::jsonb),
    'durations_by_achievement', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', id, 'name', name, 'image', image, 'count', fight_count, 'avg_duration_seconds', avg_seconds
      ) order by fight_count desc, name)
      from (select * from by_achievement order by fight_count desc, name limit 20) x
    ), '[]'::jsonb),
    'durations_by_group_size', coalesce((
      select jsonb_agg(jsonb_build_object(
        'size', group_size, 'count', fight_count, 'avg_duration_seconds', avg_seconds
      ) order by group_size)
      from by_group_size
    ), '[]'::jsonb),
    'durations_by_level', coalesce((
      select jsonb_agg(jsonb_build_object(
        'range', level_range, 'count', fight_count, 'avg_duration_seconds', avg_seconds
      ) order by sort_order)
      from by_level
    ), '[]'::jsonb)
  );
$$;
revoke all on function public.get_public_statistics() from public, anon;
grant execute on function public.get_public_statistics() to anon, authenticated;

commit;
