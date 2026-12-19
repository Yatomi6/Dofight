begin;

-- Profil public : seul le pseudo est lisible par les visiteurs (pas l'e-mail, stocké dans auth.users).
create policy profiles_public_read on public.profiles for select to anon, authenticated
  using (exists (select 1 from public.fights f where f.author_id = profiles.id and f.published));
grant select (id, display_name) on public.profiles to anon;
grant select (author_id) on public.fights to anon;

drop view public.fight_catalogue;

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
  coalesce((select jsonb_agg(jsonb_build_object('name', c.name, 'level', p.level, 'stuff', p.stuff) order by p.position)
    from public.fight_participants p join public.classes c on c.id = p.class_id
    where p.fight_id = f.id), '[]'::jsonb) as participants,
  f.video_url,
  e.id as encounter_id,
  coalesce((select jsonb_agg(jsonb_build_object('name', b.name, 'image', b.image) order by b.name)
    from public.bosses b where b.encounter_id = e.id), '[]'::jsonb) as boss_details,
  f.author_id,
  pr.display_name as author_name
from public.fights f
join public.encounters e on e.id = f.encounter_id
left join public.profiles pr on pr.id = f.author_id
where f.published;

revoke all on public.fight_catalogue from anon, authenticated;
grant select on public.fight_catalogue to anon, authenticated;

commit;
