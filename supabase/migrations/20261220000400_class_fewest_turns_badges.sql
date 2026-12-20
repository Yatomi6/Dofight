begin;

-- Badges de donjon : ajoute le record « moins de tours » par classe, en solo
-- uniquement comme les autres records par classe. Départage : moins de tours,
-- puis durée la plus courte, puis combat publié le plus ancien, puis identifiant.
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
  general_fewest_turns_solo as (
    select badge from fight_badges
    where group_size = 1
    order by turns, duration_seconds, created_at, fight_id
    limit 1
  ),
  general_fewest_turns_group as (
    select badge from fight_badges
    where group_size > 1
    order by turns, duration_seconds, created_at, fight_id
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
    where fb.group_size = 1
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
  class_fewest_turns as (
    select
      fp.class_id,
      c.name as class_name,
      c.image as class_image,
      (array_agg(fb.badge order by fb.turns, fb.duration_seconds, fb.created_at, fb.fight_id))[1] as badge
    from fight_badges fb
    join (select distinct fight_id, class_id from public.fight_participants) fp on fp.fight_id = fb.fight_id
    join public.classes c on c.id = fp.class_id
    where fb.group_size = 1
    group by fp.class_id, c.name, c.image
  ),
  class_badges as (
    select
      coalesce(cf.class_id, cl.class_id, ct.class_id) as class_id,
      coalesce(cf.class_name, cl.class_name, ct.class_name) as class_name,
      coalesce(cf.class_image, cl.class_image, ct.class_image) as class_image,
      cf.badge as fastest,
      cl.badge as lowest_level,
      ct.badge as fewest_turns
    from class_fastest cf
    full join class_lowest cl on cl.class_id = cf.class_id
    full join class_fewest_turns ct on ct.class_id = coalesce(cf.class_id, cl.class_id)
  )
  select jsonb_build_object(
    'general', jsonb_build_object(
      'fastest', (select badge from general_fastest),
      'fastest_solo', (select badge from general_fastest_solo),
      'lowest_level_solo', (select badge from general_lowest_solo),
      'fewest_turns_solo', (select badge from general_fewest_turns_solo),
      'fewest_turns_group', (select badge from general_fewest_turns_group)
    ),
    'classes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'class_id', class_id,
        'class_name', class_name,
        'class_image', class_image,
        'fastest', fastest,
        'lowest_level', lowest_level,
        'fewest_turns', fewest_turns
      ) order by class_name, class_id)
      from class_badges
    ), '[]'::jsonb)
  );
$$;
revoke all on function public.get_dungeon_badges(text) from public;
grant execute on function public.get_dungeon_badges(text) to anon, authenticated;

-- Tous les badges de donjon à plat, y compris le record de moins de tours par classe.
create or replace function public.get_all_dungeon_badges()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with dungeons as (
    select e.id, e.title, public.get_dungeon_badges(e.id) as badges
    from public.encounters e
    where e.kind = 'Donjon'
      and exists (
        select 1 from public.fights f
        where f.encounter_id = e.id and f.published
      )
  ),
  records as (
    select d.id as encounter_id, d.title as encounter_title, 'fastest'::text as badge_type,
      null::text as class_id, null::text as class_name, null::text as class_image,
      d.badges->'general'->'fastest' as fight
    from dungeons d
    union all
    select d.id, d.title, 'fastest_solo', null, null, null, d.badges->'general'->'fastest_solo'
    from dungeons d
    union all
    select d.id, d.title, 'lowest_level_solo', null, null, null, d.badges->'general'->'lowest_level_solo'
    from dungeons d
    union all
    select d.id, d.title, 'fewest_turns_solo', null, null, null, d.badges->'general'->'fewest_turns_solo'
    from dungeons d
    union all
    select d.id, d.title, 'fewest_turns_group', null, null, null, d.badges->'general'->'fewest_turns_group'
    from dungeons d
    union all
    select d.id, d.title, 'class_fastest', c->>'class_id', c->>'class_name', c->>'class_image', c->'fastest'
    from dungeons d, lateral jsonb_array_elements(d.badges->'classes') c
    union all
    select d.id, d.title, 'class_lowest_level', c->>'class_id', c->>'class_name', c->>'class_image', c->'lowest_level'
    from dungeons d, lateral jsonb_array_elements(d.badges->'classes') c
    union all
    select d.id, d.title, 'class_fewest_turns', c->>'class_id', c->>'class_name', c->>'class_image', c->'fewest_turns'
    from dungeons d, lateral jsonb_array_elements(d.badges->'classes') c
  )
  select coalesce(jsonb_agg(
    r.fight || jsonb_build_object(
      'encounter_id', r.encounter_id,
      'encounter_title', r.encounter_title,
      'badge_type', r.badge_type,
      'class_id', r.class_id,
      'class_name', r.class_name,
      'class_image', r.class_image
    )
    order by r.encounter_title, r.badge_type, r.class_name nulls first, r.fight->>'fight_id'
  ), '[]'::jsonb)
  from records r
  where r.fight is not null and r.fight <> 'null'::jsonb;
$$;
revoke all on function public.get_all_dungeon_badges() from public;
grant execute on function public.get_all_dungeon_badges() to anon, authenticated;

commit;
