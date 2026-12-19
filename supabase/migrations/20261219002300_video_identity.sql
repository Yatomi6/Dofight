begin;

-- Clé canonique d'une vidéo : même identifiant pour youtube.com/watch, youtu.be, shorts, embed, live,
-- youtube-nocookie et Dailymotion, quel que soit l'ordre des paramètres.
create or replace function public.video_key(p_url text)
returns text
language sql
immutable
as $$
  select case
    when p_url is null or btrim(p_url) = '' then null
    when btrim(p_url) ~* '^https?://(www\.|m\.)?youtu\.be/([A-Za-z0-9_-]{6,})' then
      'youtube:' || (regexp_match(btrim(p_url), '^https?://(?:www\.|m\.)?youtu\.be/([A-Za-z0-9_-]{6,})', 'i'))[1]
    when btrim(p_url) ~* '^https?://(www\.|m\.)?youtube(?:-nocookie)?\.com/watch\?(.*&)?v=([A-Za-z0-9_-]{6,})' then
      'youtube:' || (regexp_match(btrim(p_url), '^https?://(?:www\.|m\.)?youtube(?:-nocookie)?\.com/watch\?(?:.*&)?v=([A-Za-z0-9_-]{6,})', 'i'))[1]
    when btrim(p_url) ~* '^https?://(www\.|m\.)?youtube(?:-nocookie)?\.com/(embed|shorts|live)/([A-Za-z0-9_-]{6,})' then
      'youtube:' || (regexp_match(btrim(p_url), '^https?://(?:www\.|m\.)?youtube(?:-nocookie)?\.com/(?:embed|shorts|live)/([A-Za-z0-9_-]{6,})', 'i'))[1]
    when btrim(p_url) ~* '^https?://(www\.)?dailymotion\.com/video/([A-Za-z0-9]+)' then
      'dailymotion:' || (regexp_match(btrim(p_url), '^https?://(?:www\.)?dailymotion\.com/video/([A-Za-z0-9]+)', 'i'))[1]
    when btrim(p_url) ~* '^https?://dai\.ly/([A-Za-z0-9]+)' then
      'dailymotion:' || (regexp_match(btrim(p_url), '^https?://dai\.ly/([A-Za-z0-9]+)', 'i'))[1]
    else 'url:' || btrim(p_url)
  end;
$$;
revoke all on function public.video_key(text) from public;
grant execute on function public.video_key(text) to anon, authenticated;

-- Recherche un combat publié utilisant déjà la même vidéo (hors publication en cours d'édition).
create or replace function public.find_duplicate_video(p_url text, p_exclude text default '')
returns table (id text, title text)
language sql
stable
security definer
set search_path = public
as $$
  select f.id, e.title
  from public.fights f
  join public.encounters e on e.id = f.encounter_id
  where f.published and e.kind = 'Donjon'
    and public.video_key(f.video_url) = public.video_key(p_url)
    and (p_exclude is null or p_exclude = '' or f.id <> p_exclude)
  order by f.created_at desc
  limit 1;
$$;
revoke all on function public.find_duplicate_video(text, text) from public;
grant execute on function public.find_duplicate_video(text, text) to anon, authenticated;

drop index if exists public.fights_video_url_idx;
create index if not exists fights_video_key_idx on public.fights (public.video_key(video_url));

commit;
