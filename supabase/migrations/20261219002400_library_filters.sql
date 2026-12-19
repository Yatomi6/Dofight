begin;

-- Vue publique enrichie : ajoute la taille du groupe et les niveaux min/max des personnages
-- pour permettre le tri de la bibliothèque sans agrégats côté client.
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
    from public.bosses b where b.encounter_id = e.id), '')) as search_text,
  (select count(*) from public.fight_participants p where p.fight_id = f.id)::int as group_size,
  coalesce((select min(p.level) from public.fight_participants p where p.fight_id = f.id), 0)::int as min_level,
  coalesce((select max(p.level) from public.fight_participants p where p.fight_id = f.id), 0)::int as max_level
from public.fights f
join public.encounters e on e.id = f.encounter_id
left join public.profiles pr on pr.id = f.author_id
where f.published;

revoke all on public.fight_catalogue from anon, authenticated;
grant select on public.fight_catalogue to anon, authenticated;

commit;
