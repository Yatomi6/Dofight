begin;

alter table public.classes add column image text check (char_length(image) <= 500);
alter table public.achievements drop constraint if exists achievements_encounter_id_name_key;

commit;
