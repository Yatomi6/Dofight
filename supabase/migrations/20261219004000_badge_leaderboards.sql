begin;

-- Tous les badges de donjon en une seule lecture publique : records généraux
-- et records par classe, avec le donjon, le combat et l'auteur associés.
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
    select d.id, d.title, 'class_fastest', c->>'class_id', c->>'class_name', c->>'class_image', c->'fastest'
    from dungeons d, lateral jsonb_array_elements(d.badges->'classes') c
    union all
    select d.id, d.title, 'class_lowest_level', c->>'class_id', c->>'class_name', c->>'class_image', c->'lowest_level'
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

-- La vue publique expose le nombre de badges de donjon détenus par chaque combat
-- pour permettre le tri de la bibliothèque.
drop view if exists public.fight_catalogue;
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
  coalesce((select max(p.level) from public.fight_participants p where p.fight_id = f.id)::integer, 0) as max_level,
  public.search_norm(pr.display_name) as author_search,
  coalesce(bc.badge_count, 0) as badge_count
from public.fights f
join public.encounters e on e.id = f.encounter_id
left join public.profiles pr on pr.id = f.author_id
left join (
  select b->>'fight_id' as fight_id, count(*)::integer as badge_count
  from jsonb_array_elements(public.get_all_dungeon_badges()) b
  group by b->>'fight_id'
) bc on bc.fight_id = f.id::text
where f.published;
revoke all on public.fight_catalogue from anon, authenticated;
grant select on public.fight_catalogue to anon, authenticated;

commit;
