begin;

-- 1. Format Google AdSense (script) et URLs tierces strictement en https.
alter table public.support_entries add column if not exists adsense_client text;
alter table public.support_entries add column if not exists adsense_slot text;

alter table public.support_entries drop constraint if exists support_entries_url_http;
alter table public.support_entries drop constraint if exists support_entries_image_http;
alter table public.support_entries drop constraint if exists support_entries_embed_http;
alter table public.support_entries drop constraint if exists support_entries_shape_check;

alter table public.support_entries
  add constraint support_entries_url_http check (url is null or (char_length(url) <= 500 and url ~* '^https://[^[:space:]]+$')),
  add constraint support_entries_image_http check (image_url is null or (char_length(image_url) <= 500 and image_url ~* '^https://[^[:space:]]+$')),
  add constraint support_entries_embed_http check (embed_url is null or (char_length(embed_url) <= 1000 and embed_url ~* '^https://[^[:space:]]+$')),
  add constraint support_entries_adsense_check check (
    (adsense_client is null and adsense_slot is null)
    or (adsense_client ~ '^ca-pub-[0-9]{16}$' and adsense_slot ~ '^[0-9]{6,20}$')
  ),
  add constraint support_entries_shape_check check (
    (kind = 'link' and url is not null and image_url is null and embed_url is null and adsense_client is null and adsense_slot is null)
    or
    (kind = 'ad' and (
      (embed_url is not null and url is null and image_url is null and adsense_client is null and adsense_slot is null)
      or (embed_url is null and url is not null and image_url is not null and adsense_client is null and adsense_slot is null)
      or (embed_url is null and url is null and image_url is null and adsense_client is not null and adsense_slot is not null)
    ))
  );

-- 2. Limite explicite de 100 entrées de soutien (alignée sur l'application).
create or replace function public.limit_support_entries()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from public.support_entries) >= 100 then
    raise exception 'SUPPORT_LIMIT_REACHED';
  end if;
  return new;
end;
$$;
revoke all on function public.limit_support_entries() from public, anon, authenticated;
drop trigger if exists limit_support_entries on public.support_entries;
create trigger limit_support_entries before insert on public.support_entries
  for each row execute function public.limit_support_entries();

commit;
