begin;

-- 1. Validation forte des liens du profil en base (miroir des règles de src/lib/profile.ts).
create or replace function public.profile_links_valid(p_links jsonb)
returns boolean
language plpgsql
immutable
set search_path = public
as $$
declare
  v_item jsonb;
  v_label text;
  v_url text;
  v_seen text[] := array[]::text[];
begin
  if p_links is null then return true; end if;
  if jsonb_typeof(p_links) <> 'array' or jsonb_array_length(p_links) > 5 then return false; end if;
  for v_item in select value from jsonb_array_elements(p_links) loop
    if jsonb_typeof(v_item) <> 'object' then return false; end if;
    if jsonb_typeof(v_item->'label') is distinct from 'string' or jsonb_typeof(v_item->'url') is distinct from 'string' then
      return false;
    end if;
    v_label := btrim(v_item->>'label');
    v_url := btrim(v_item->>'url');
    if char_length(v_label) < 1 or char_length(v_label) > 40 then return false; end if;
    if char_length(v_url) < 1 or char_length(v_url) > 300 then return false; end if;
    if v_url !~* '^https?://[^/?#@[:space:]]+([/?#][^[:space:]]*)?$' then return false; end if;
    if lower(v_url) = any(v_seen) then return false; end if;
    v_seen := array_append(v_seen, lower(v_url));
  end loop;
  return true;
end;
$$;
alter table public.profiles drop constraint if exists profiles_links_check;
alter table public.profiles add constraint profiles_links_check check (public.profile_links_valid(links));

-- 2. Les captures d'écran font partie des données cruciales notifiées aux abonnés.
alter table public.user_notifications drop constraint if exists user_notifications_changes_check;
alter table public.user_notifications add constraint user_notifications_changes_check check (
  changes <@ array['encounter', 'turns', 'duration', 'video', 'composition', 'achievements', 'screenshots']::text[]
  and (
    (type = 'new_fight' and cardinality(changes) = 0)
    or (type = 'fight_updated' and cardinality(changes) > 0)
  )
);

-- Appelée par l'édition d'un combat après ajout/retrait réussi de captures.
create or replace function public.notify_fight_screenshots(p_fight_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_fight record;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if public.is_banned(v_uid) then raise exception 'BANNED'; end if;
  select author_id, published into v_fight from public.fights where id = p_fight_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_fight.author_id is distinct from v_uid and not public.is_admin(v_uid) then raise exception 'FORBIDDEN'; end if;
  if v_fight.published
     and v_fight.author_id is not null
     and exists (select 1 from public.profiles p where p.id = v_fight.author_id) then
    insert into public.user_notifications (user_id, author_id, fight_id, type, changes)
    select af.follower_id, v_fight.author_id, p_fight_id, 'fight_updated', array['screenshots']
    from public.author_follows af
    where af.author_id = v_fight.author_id;
  end if;
end;
$$;
revoke all on function public.notify_fight_screenshots(text) from public, anon, authenticated;
grant execute on function public.notify_fight_screenshots(text) to authenticated;

commit;
