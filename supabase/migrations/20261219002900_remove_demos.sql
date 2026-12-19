-- Suppression des combats et rencontres de démonstration, de la colonne is_demo
-- et des références associées dans les vues et fonctions RPC.

begin;

-- 1. Données de démonstration.
delete from public.fight_reports
where fight_id in (
  select f.id from public.fights f
  join public.encounters e on e.id = f.encounter_id
  where e.is_demo
);

delete from public.fights
where encounter_id in (select id from public.encounters where is_demo);

delete from public.bosses
where encounter_id in (select id from public.encounters where is_demo);

delete from public.achievements
where encounter_id in (select id from public.encounters where is_demo);

delete from public.encounters where is_demo;

-- 2. Vue et fonctions dépendant de encounters.is_demo.
drop view if exists public.fight_catalogue;
drop function if exists public.search_dungeons(text, integer, integer);

create or replace function public.assert_fight_payload(
  p_encounter_id text,
  p_turns integer,
  p_duration_seconds integer,
  p_video_url text,
  p_description text,
  p_participants jsonb,
  p_achievement_ids text[]
)
returns void
language plpgsql
security definer
set search_path = 'public'
as $$
declare
  v_kind text;
begin
  if p_turns is null or p_turns < 1 or p_turns > 1000 then raise exception 'INVALID_TURNS'; end if;
  if p_duration_seconds is null or p_duration_seconds < 1 or p_duration_seconds > 86400 then raise exception 'INVALID_DURATION'; end if;
  if p_description is null or char_length(btrim(p_description)) < 1 or char_length(p_description) > 10000 then raise exception 'INVALID_DESCRIPTION'; end if;
  if p_video_url is null or char_length(p_video_url) > 500 or p_video_url !~* '^https?://' then raise exception 'INVALID_VIDEO'; end if;
  select kind into v_kind from public.encounters where id = p_encounter_id;
  if not found or v_kind <> 'Donjon' then raise exception 'INVALID_ENCOUNTER'; end if;
  if p_participants is null or jsonb_typeof(p_participants) <> 'array'
     or jsonb_array_length(p_participants) < 1 or jsonb_array_length(p_participants) > 8 then
    raise exception 'INVALID_TEAM';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_participants) as entry
    where jsonb_typeof(entry) <> 'object'
      or entry->>'class_id' is null
      or not exists (select 1 from public.classes c where c.id = entry->>'class_id')
      or entry->>'level' is null or entry->>'level' !~ '^[0-9]{1,3}$'
      or (entry->>'level')::integer < 1 or (entry->>'level')::integer > 200
      or char_length(coalesce(entry->>'stuff', '')) > 2000
  ) then
    raise exception 'INVALID_TEAM';
  end if;
  if p_achievement_ids is not null and exists (
    select 1 from unnest(p_achievement_ids) as wanted
    where not exists (
      select 1 from public.achievements a where a.id = wanted and a.encounter_id = p_encounter_id
    )
  ) then
    raise exception 'INVALID_ACHIEVEMENT';
  end if;
end;
$$;

-- 3. Suppression de la colonne de démonstration.
alter table public.encounters drop column is_demo;

-- 4. Vue publique reconstruite sans is_demo.
create view public.fight_catalogue with (security_invoker = true) as
select f.id, e.title, e.kind, e.level, f.turns, f.description,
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
    from public.bosses b where b.encounter_id = e.id), '')) as search_text,
  (select count(*) from public.fight_participants p where p.fight_id = f.id)::integer as group_size,
  coalesce((select min(p.level) from public.fight_participants p where p.fight_id = f.id)::integer, 0) as min_level,
  coalesce((select max(p.level) from public.fight_participants p where p.fight_id = f.id)::integer, 0) as max_level
from public.fights f
join public.encounters e on e.id = f.encounter_id
left join public.profiles pr on pr.id = f.author_id
where f.published;

revoke all on public.fight_catalogue from anon, authenticated;
grant select on public.fight_catalogue to anon, authenticated;

-- 5. Fonctions RPC publiques sans démonstration.
create function public.search_dungeons(
  p_query text default '',
  p_limit integer default 20,
  p_offset integer default 0
)
returns table (id text, title text, level smallint, bosses jsonb, total_count bigint)
language sql
stable
security definer
set search_path = 'public'
as $$
  with q as (select public.search_norm(btrim(coalesce(p_query, ''))) as needle),
  matched as (
    select e.id, e.title, e.level,
      coalesce((select jsonb_agg(jsonb_build_object('name', b.name, 'image', b.image) order by b.name)
        from public.bosses b where b.encounter_id = e.id), '[]'::jsonb) as bosses
    from public.encounters e, q
    where e.kind = 'Donjon'
      and (
        q.needle = ''
        or strpos(public.search_norm(e.title), q.needle) > 0
        or exists (select 1 from public.bosses b where b.encounter_id = e.id and strpos(public.search_norm(b.name), q.needle) > 0)
      )
  )
  select m.id, m.title, m.level, m.bosses, count(*) over () as total_count
  from matched m
  order by m.title, m.id
  limit greatest(1, least(coalesce(p_limit, 20), 50))
  offset greatest(0, coalesce(p_offset, 0));
$$;
revoke all on function public.search_dungeons(text, integer, integer) from public, anon;
grant execute on function public.search_dungeons(text, integer, integer) to anon, authenticated;

create or replace function public.count_dungeons(p_query text default '')
returns bigint
language sql
stable
security definer
set search_path = 'public'
as $$
  with q as (select public.search_norm(btrim(coalesce(p_query, ''))) as needle)
  select count(*)::bigint
  from public.encounters e, q
  where e.kind = 'Donjon'
    and (
      q.needle = ''
      or strpos(public.search_norm(e.title), q.needle) > 0
      or exists (select 1 from public.bosses b where b.encounter_id = e.id and strpos(public.search_norm(b.name), q.needle) > 0)
    );
$$;
revoke all on function public.count_dungeons(text) from public, anon;
grant execute on function public.count_dungeons(text) to anon, authenticated;

create or replace function public.get_public_stats()
returns jsonb
language sql
stable
security definer
set search_path = 'public'
as $$
  select jsonb_build_object(
    'total_fights', (select count(*) from public.fights f join public.encounters e on e.id = f.encounter_id where f.published and e.kind = 'Donjon'),
    'classes', coalesce((
      select jsonb_agg(jsonb_build_object('name', x.name, 'count', x.cnt) order by x.name)
      from (
        select c.name, count(distinct f.id)::bigint as cnt
        from public.fights f
        join public.encounters e on e.id = f.encounter_id
        join public.fight_participants p on p.fight_id = f.id
        join public.classes c on c.id = p.class_id
        where f.published and e.kind = 'Donjon'
        group by c.name
      ) x
    ), '[]'::jsonb)
  );
$$;
revoke all on function public.get_public_stats() from public, anon;
grant execute on function public.get_public_stats() to anon, authenticated;

create or replace function public.get_public_statistics()
returns jsonb
language sql
stable
security definer
set search_path = 'public'
as $$
  with published_fights as (
    select f.id, f.duration_seconds, e.id as encounter_id, e.title, e.level,
      (select count(*) from public.fight_participants p where p.fight_id = f.id)::int as group_size
    from public.fights f
    join public.encounters e on e.id = f.encounter_id
    where f.published and e.kind = 'Donjon'
  ),
  by_dungeon as (
    select encounter_id, title, level,
      count(*)::int as fight_count,
      round(avg(duration_seconds))::int as avg_seconds
    from published_fights
    group by encounter_id, title, level
  ),
  by_class as (
    select c.name,
      count(distinct r.id)::int as fight_count,
      round(avg(r.duration_seconds))::int as avg_seconds
    from published_fights r
    join public.fight_participants p on p.fight_id = r.id
    join public.classes c on c.id = p.class_id
    group by c.id, c.name
  ),
  by_achievement as (
    select a.id, a.name, a.image,
      count(distinct r.id)::int as fight_count,
      round(avg(r.duration_seconds))::int as avg_seconds
    from published_fights r
    join public.fight_achievements fa on fa.fight_id = r.id
    join public.achievements a on a.id = fa.achievement_id
    group by a.id, a.name, a.image
  ),
  by_group_size as (
    select group_size,
      count(*)::int as fight_count,
      round(avg(duration_seconds))::int as avg_seconds
    from published_fights
    group by group_size
  ),
  by_level as (
    select
      case when level <= 50 then '1–50' when level <= 100 then '51–100' when level <= 150 then '101–150' else '151–200' end as level_range,
      case when level <= 50 then 1 when level <= 100 then 2 when level <= 150 then 3 else 4 end as sort_order,
      count(*)::int as fight_count,
      round(avg(duration_seconds))::int as avg_seconds
    from published_fights
    group by 1, 2
  )
  select public.get_public_stats() || jsonb_build_object(
    'avg_duration_seconds', coalesce((select round(avg(duration_seconds))::int from published_fights), 0),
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
