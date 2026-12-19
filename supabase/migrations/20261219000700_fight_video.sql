begin;

alter table public.fights add column video_url text check (video_url ~ '^https?://' and char_length(video_url) <= 500);
update public.fights set video_url = 'https://www.youtube.com/' where video_url is null;
alter table public.fights alter column video_url set not null;

grant select (video_url) on public.fights to anon, authenticated;
grant insert (video_url) on public.fights to authenticated;

create or replace view public.fight_catalogue with (security_invoker = true) as
select f.id, e.title, e.kind, e.level, f.turns, f.description, e.is_demo,
  coalesce((select array_agg(c.name order by p.position) from public.fight_participants p
    join public.classes c on c.id = p.class_id where p.fight_id = f.id), '{}'::text[]) as team,
  coalesce((select array_agg(b.name order by b.name) from public.bosses b where b.encounter_id = e.id), '{}'::text[]) as bosses,
  coalesce((select array_agg(a.name order by a.name) from public.fight_achievements fa
    join public.achievements a on a.id = fa.achievement_id
    where fa.fight_id = f.id and a.encounter_id = e.id), '{}'::text[]) as achievements,
  f.created_at,
  f.duration_minutes,
  coalesce((select jsonb_agg(jsonb_build_object('name', c.name, 'level', p.level, 'stuff', p.stuff) order by p.position)
    from public.fight_participants p join public.classes c on c.id = p.class_id
    where p.fight_id = f.id), '[]'::jsonb) as participants,
  f.video_url
from public.fights f join public.encounters e on e.id = f.encounter_id
where f.published;

commit;
