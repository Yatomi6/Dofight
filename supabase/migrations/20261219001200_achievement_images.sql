alter table public.achievements add column if not exists image text check (char_length(image) <= 500);
