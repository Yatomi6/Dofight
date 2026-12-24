begin;

-- 2. Autorise les avatars Google en plus des avatars Discord dans les profils.
alter table public.profiles drop constraint if exists profiles_avatar_url_check;
alter table public.profiles add constraint profiles_avatar_url_check
  check (
    avatar_url is null
    or (
      char_length(avatar_url) between 10 and 500
      and avatar_url ~ '^https://(cdn\.discordapp\.com|lh[0-9]\.googleusercontent\.com)/[^[:space:]]+$'
    )
  );

-- Conserve le nom historique de la fonction pour les appelants existants,
-- mais accepte désormais les métadonnées Discord et Google.
create or replace function public.discord_avatar_url(p_meta jsonb)
returns text
language sql
immutable
set search_path = public
as $$
  select case
    when candidate is null then null
    when char_length(candidate) between 10 and 500
      and candidate ~ '^https://(cdn\.discordapp\.com|lh[0-9]\.googleusercontent\.com)/[^[:space:]]+$'
    then candidate
    else null
  end
  from (
    select nullif(btrim(coalesce(
      nullif(btrim(p_meta->>'avatar_url'), ''),
      nullif(btrim(p_meta->>'picture'), ''),
      ''
    )), '') as candidate
  ) values_source;
$$;
revoke all on function public.discord_avatar_url(jsonb) from public, anon, authenticated;

-- Rattrape les profils Google déjà créés (avatars et métadonnées).
update public.profiles p
set avatar_url = public.discord_avatar_url(u.raw_user_meta_data)
from auth.users u
where u.id = p.id
  and p.avatar_url is distinct from public.discord_avatar_url(u.raw_user_meta_data);

commit;
