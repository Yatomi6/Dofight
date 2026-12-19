begin;

alter table public.fights add column duration_minutes smallint check (duration_minutes between 1 and 600);
update public.fights set duration_minutes = greatest(1, ceil(turns / 2.0)::smallint) where duration_minutes is null;
alter table public.fights alter column duration_minutes set not null;

alter table public.fight_participants add column level smallint check (level between 1 and 200);
update public.fight_participants p set level = e.level
  from public.fights f join public.encounters e on e.id = f.encounter_id
  where p.fight_id = f.id and p.level is null;
alter table public.fight_participants alter column level set not null;
alter table public.fight_participants add column stuff text check (char_length(stuff) <= 2000);

grant insert (fight_id, position, class_id, level, stuff) on public.fight_participants to authenticated;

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
    where p.fight_id = f.id), '[]'::jsonb) as participants
from public.fights f join public.encounters e on e.id = f.encounter_id
where f.published;

commit;
