begin;

drop view public.fight_catalogue;

alter table public.fights add column duration_seconds integer check (duration_seconds between 1 and 86400);
update public.fights set duration_seconds = duration_minutes * 60;
alter table public.fights alter column duration_seconds set not null;
alter table public.fights drop column duration_minutes;

grant select (duration_seconds) on public.fights to anon, authenticated;
grant insert (duration_seconds) on public.fights to authenticated;

-- Modification de ses propres publications.
grant update (encounter_id, turns, duration_seconds, video_url, description, published) on public.fights to authenticated;
create policy own_fights_update on public.fights for update to authenticated
  using (author_id = (select auth.uid()))
  with check (author_id = (select auth.uid()));

grant delete on public.fight_participants to authenticated;
create policy own_participants_delete on public.fight_participants for delete to authenticated
  using (exists (select 1 from public.fights f where f.id = fight_id and f.author_id = (select auth.uid())));

grant delete on public.fight_achievements to authenticated;
create policy own_achievements_delete on public.fight_achievements for delete to authenticated
  using (exists (select 1 from public.fights f where f.id = fight_id and f.author_id = (select auth.uid())));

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
    from public.bosses b where b.encounter_id = e.id), '[]'::jsonb) as boss_details
from public.fights f join public.encounters e on e.id = f.encounter_id
where f.published;

revoke all on public.fight_catalogue from anon, authenticated;
grant select on public.fight_catalogue to anon, authenticated;

commit;
