begin;

-- 1. Temps forts : plafond 20 par utilisateur et par combat, suppression admin.
drop policy if exists fight_timestamps_delete_admin on public.fight_timestamps;
create policy fight_timestamps_delete_admin on public.fight_timestamps for delete to authenticated
  using (public.is_admin());

create or replace function public.limit_fight_timestamps()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if new.author_id is distinct from v_uid then raise exception 'FORBIDDEN'; end if;
  if public.is_banned(v_uid) then raise exception 'BANNED'; end if;
  if (select count(*) from public.fight_timestamps
      where author_id = v_uid and fight_id = new.fight_id) >= 20 then
    raise exception 'RATE_FIGHT';
  end if;
  if (select count(*) from public.fight_timestamps
      where author_id = v_uid and created_at > now() - interval '24 hours') >= 100 then
    raise exception 'RATE_DAILY';
  end if;
  return new;
end;
$$;
revoke all on function public.limit_fight_timestamps() from public, anon, authenticated;

-- 2. Captures : l'auteur et les admins relisent les captures d'un combat masqué
-- (édition, export, nettoyage storage).
drop policy if exists fight_screenshots_owner_read on public.fight_screenshots;
create policy fight_screenshots_owner_read on public.fight_screenshots for select to authenticated
  using (exists (
    select 1 from public.fights f
    where f.id = fight_id and (f.author_id = (select auth.uid()) or public.is_admin())
  ));

-- Un seul écran de fin par combat.
create unique index if not exists fight_screenshots_one_end_screen
  on public.fight_screenshots (fight_id) where kind = 'fin_combat';

-- Validation en base : chemin coherent avec le combat et 6 captures maximum par combat.
create or replace function public.validate_fight_screenshot()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if split_part(new.storage_path, '/', 2) <> new.fight_id then
    raise exception 'INVALID_SCREENSHOT_PATH';
  end if;
  if tg_op = 'INSERT' then
    if (select count(*) from public.fight_screenshots where fight_id = new.fight_id) >= 6 then
      raise exception 'SCREENSHOT_LIMIT';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.validate_fight_screenshot() from public, anon, authenticated;
drop trigger if exists fight_screenshots_validate on public.fight_screenshots;
create trigger fight_screenshots_validate before insert or update on public.fight_screenshots
  for each row execute function public.validate_fight_screenshot();

-- Upload storage limite aux combats de l'utilisateur (ou admin) et a 6 fichiers par dossier de combat.
create or replace function public.can_upload_fight_screenshot(p_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = public, storage
as $$
declare
  v_uid uuid := auth.uid();
  v_fight text := split_part(p_name, '/', 2);
  v_folder text;
  v_count integer;
begin
  if v_uid is null then return false; end if;
  if split_part(p_name, '/', 1) <> v_uid::text then return false; end if;
  if v_fight = '' then return false; end if;
  if not exists (
    select 1 from public.fights f
    where f.id = v_fight and (f.author_id = v_uid or public.is_admin())
  ) then
    return false;
  end if;
  v_folder := split_part(p_name, '/', 1) || '/' || v_fight || '/';
  select count(*) into v_count
  from storage.objects o
  where o.bucket_id = 'fight-screenshots' and o.name like v_folder || '%';
  return v_count < 6;
end;
$$;
revoke all on function public.can_upload_fight_screenshot(text) from public, anon;
grant execute on function public.can_upload_fight_screenshot(text) to authenticated;

drop policy if exists "fight_screenshots_storage_insert" on storage.objects;
create policy "fight_screenshots_storage_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'fight-screenshots' and public.can_upload_fight_screenshot(name));

commit;
