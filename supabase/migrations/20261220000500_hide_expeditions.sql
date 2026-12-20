begin;

-- Les expéditions restent en stock en base avec leur propre type, comme les
-- quêtes, mais ne sont plus proposées sur le site public (seuls les donjons le
-- sont via PUBLIC_FIGHT_KINDS et le filtre e.kind = 'Donjon' des RPC).
alter table public.encounters drop constraint if exists encounters_kind_check;
alter table public.encounters add constraint encounters_kind_check
  check (kind in ('Donjon', 'Quête', 'Défi', 'Expédition'));

update public.encounters
set kind = 'Expédition'
where kind = 'Donjon'
  and (
    title like 'Expédition - %'
    or title like 'Expédition de l''Audace - %'
    or title like 'Expédition de la Bravoure - %'
  );

commit;
