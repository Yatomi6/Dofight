begin;

-- Les succès importés par erreur (victoires de boss) sont remplacés par les succès de défi des donjons.
delete from public.fight_achievements where achievement_id like 'dofindex-achievement-%';
delete from public.achievements where id like 'dofindex-achievement-%';

commit;
