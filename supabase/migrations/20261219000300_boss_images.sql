begin;

alter table public.bosses
  add column image text check (char_length(image) <= 500);

commit;
