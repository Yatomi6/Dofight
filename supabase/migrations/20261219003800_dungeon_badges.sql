begin;

-- Badges par donjon : records généraux (vitesse toutes compositions, vitesse solo,
-- niveau le plus bas en solo) et records par classe (vitesse avec la classe,
-- niveau le plus bas en solo avec la classe).
-- Les records portent uniquement sur les combats publiés des donjons.
-- Départage : moins de tours, puis combat publié le plus ancien, puis identifiant.
create or replace function public.get_dungeon_badges(p_encounter_id text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with target as (
    select e.id
    from public.encounters e
    where e.id = p_encounter_id
      and e.kind = 'Donjon'
  ),
  fight_rows as (
    select
      f.id as fight_id,
      f.duration_seconds,
      f.turns,
      f.created_at,
      f.author_id,
      pr.display_name as author_name,
      (select count(*) from public.fight_participants p where p.fight_id = f.id)::int as group_size,
      coalesce((select min(p.level) from public.fight_participants p where p.fight_id = f.id), 0)::int as min_level,
      coalesce((select max(p.level) from public.fight_participants p where p.fight_id = f.id), 0)::int as max_level,
      coalesce((
        select jsonb_agg(c.name order by p.position)
        from public.fight_participants p
        join public.classes c on c.id = p.class_id
        where p.fight_id = f.id
      ), '[]'::jsonb) as team
    from public.fights f
    join target t on t.id = f.encounter_id
    left join public.profiles pr on pr.id = f.author_id
    where f.published
  ),
  fight_badges as (
    select
      fr.*,
      jsonb_build_object(
        'fight_id', fr.fight_id,
        'duration_seconds', fr.duration_seconds,
        'turns', fr.turns,
        'group_size', fr.group_size,
        'min_level', fr.min_level,
        'max_level', fr.max_level,
        'team', fr.team,
        'created_at', fr.created_at,
        'author_id', fr.author_id,
        'author_name', fr.author_name
      ) as badge
    from fight_rows fr
  ),
  general_fastest as (
    select badge from fight_badges
    order by duration_seconds, turns, created_at, fight_id
    limit 1
  ),
  general_fastest_solo as (
    select badge from fight_badges
    where group_size = 1
    order by duration_seconds, turns, created_at, fight_id
    limit 1
  ),
  general_lowest_solo as (
    select badge from fight_badges
    where group_size = 1
    order by min_level, turns, created_at, fight_id
    limit 1
  ),
  class_fastest as (
    select
      fp.class_id,
      c.name as class_name,
      c.image as class_image,
      (array_agg(fb.badge order by fb.duration_seconds, fb.turns, fb.created_at, fb.fight_id))[1] as badge
    from fight_badges fb
    join (select distinct fight_id, class_id from public.fight_participants) fp on fp.fight_id = fb.fight_id
    join public.classes c on c.id = fp.class_id
    group by fp.class_id, c.name, c.image
  ),
  class_lowest as (
    select
      fp.class_id,
      c.name as class_name,
      c.image as class_image,
      (array_agg(fb.badge order by fb.min_level, fb.turns, fb.created_at, fb.fight_id))[1] as badge
    from fight_badges fb
    join (select distinct fight_id, class_id from public.fight_participants) fp on fp.fight_id = fb.fight_id
    join public.classes c on c.id = fp.class_id
    where fb.group_size = 1
    group by fp.class_id, c.name, c.image
  ),
  class_badges as (
    select
      coalesce(cf.class_id, cl.class_id) as class_id,
      coalesce(cf.class_name, cl.class_name) as class_name,
      coalesce(cf.class_image, cl.class_image) as class_image,
      cf.badge as fastest,
      cl.badge as lowest_level
    from class_fastest cf
    full join class_lowest cl on cl.class_id = cf.class_id
  )
  select jsonb_build_object(
    'general', jsonb_build_object(
      'fastest', (select badge from general_fastest),
      'fastest_solo', (select badge from general_fastest_solo),
      'lowest_level_solo', (select badge from general_lowest_solo)
    ),
    'classes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'class_id', class_id,
        'class_name', class_name,
        'class_image', class_image,
        'fastest', fastest,
        'lowest_level', lowest_level
      ) order by class_name, class_id)
      from class_badges
    ), '[]'::jsonb)
  );
$$;
revoke all on function public.get_dungeon_badges(text) from public;
grant execute on function public.get_dungeon_badges(text) to anon, authenticated;

commit;
