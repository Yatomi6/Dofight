begin;

-- 1. Ordre d’affichage des captures d’écran.
alter table public.fight_screenshots add column if not exists position integer;

with ranked as (
  select id, row_number() over (partition by fight_id order by created_at asc, id asc) - 1 as computed_position
  from public.fight_screenshots
)
update public.fight_screenshots s
set position = ranked.computed_position
from ranked
where s.id = ranked.id;

alter table public.fight_screenshots alter column position set default 0;
alter table public.fight_screenshots alter column position set not null;
alter table public.fight_screenshots drop constraint if exists fight_screenshots_position_check;
alter table public.fight_screenshots add constraint fight_screenshots_position_check
  check (position between 0 and 63);

create index if not exists fight_screenshots_order_idx
  on public.fight_screenshots (fight_id, position, created_at, id);

-- 2. L’auteur du combat ou un admin peut réorganiser et modifier les légendes/types.
grant update on public.fight_screenshots to authenticated;

drop policy if exists fight_screenshots_update_own on public.fight_screenshots;
create policy fight_screenshots_update_own on public.fight_screenshots for update to authenticated
  using (exists (
    select 1 from public.fights f
    where f.id = fight_id and (f.author_id = (select auth.uid()) or public.is_admin())
  ))
  with check (exists (
    select 1 from public.fights f
    where f.id = fight_id and (f.author_id = (select auth.uid()) or public.is_admin())
  ));

commit;
