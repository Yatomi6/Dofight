begin;

create table public.account_removals (
  user_id uuid primary key references auth.users on delete cascade,
  requested_at timestamptz not null default now()
);
create table public.capture_cleanup (
  path text primary key, actor uuid, queued_at timestamptz not null default now()
);
create table public.publication_requests (
  actor uuid references auth.users on delete cascade, token uuid, fight text references public.fights on delete cascade,
  primary key (actor, token)
);
create table public.write_budget (
  actor uuid primary key references auth.users on delete cascade,
  started timestamptz not null, attempts int not null, bytes bigint not null
);
create table public.capture_moderation (
  capture uuid primary key, fight text not null, actor uuid references auth.users on delete set null,
  reason text not null check(length(btrim(reason)) between 3 and 300), removed_at timestamptz not null default now()
);
alter table public.account_removals enable row level security;
alter table public.capture_cleanup enable row level security;
alter table public.publication_requests enable row level security;
alter table public.write_budget enable row level security;
alter table public.capture_moderation enable row level security;
revoke all on public.account_removals,public.capture_cleanup,public.publication_requests,public.write_budget,public.capture_moderation from public,anon,authenticated;
grant select on public.capture_moderation to authenticated;
create policy moderation_history on public.capture_moderation for select to authenticated using (public.is_admin());

create function public.consume_write_budget(p_bytes integer) returns boolean language plpgsql security definer set search_path = public as $$
declare b public.write_budget;
begin
  if auth.uid() is null or p_bytes is null or p_bytes < 0 then return false; end if;
  insert into public.write_budget as w values(auth.uid(),now(),1,p_bytes)
  on conflict(actor) do update set
    started=case when w.started<=now()-interval '1 minute' then now() else w.started end,
    attempts=case when w.started<=now()-interval '1 minute' then 1 else w.attempts+1 end,
    bytes=case when w.started<=now()-interval '1 minute' then p_bytes else w.bytes+p_bytes end
  returning * into b;
  return b.attempts<=40 and b.bytes<=24000000;
end $$;

-- Sérialiser les écritures avec le début du retrait, y compris via RPC.
create function public.guard_account_write() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and current_setting('dofight.account_deletion',true) is distinct from 'on' then
    perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
    if exists(select from public.account_removals where user_id=auth.uid()) or not exists(select from auth.users where id=auth.uid()) then
      raise exception 'ACCOUNT_PENDING';
    end if;
  end if;
  return new;
end $$;
do $$ declare t text;
begin
  foreach t in array array['profiles','fights','fight_screenshots','fight_favorites','author_follows','fight_reports','guide_entries','user_notifications','fight_timestamps','saved_filters'] loop
    execute format('create trigger account_guard before insert or update on public.%I for each row execute function public.guard_account_write()',t);
  end loop;
end $$;
create trigger account_guard before insert on storage.objects for each row when (new.bucket_id='fight-screenshots') execute function public.guard_account_write();

create function public.track_capture_cleanup() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_table_schema='storage' then
    delete from public.capture_cleanup where path=old.name;
  elsif tg_op='DELETE' then
    insert into public.capture_cleanup(path,actor) values(old.storage_path,auth.uid()) on conflict do nothing;
  end if;
  return old;
end $$;
create trigger queue_cleanup after delete on public.fight_screenshots for each row execute function public.track_capture_cleanup();
create trigger finish_cleanup after delete on storage.objects for each row when(old.bucket_id='fight-screenshots') execute function public.track_capture_cleanup();
create unique index capture_path on public.fight_screenshots(storage_path);

create function public.begin_account_deletion() returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid:=auth.uid(); result jsonb;
begin
  if u is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.is_admin() and public.site_write_block_code('general') is not null then raise exception 'SITE_BLOCKED'; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text,0));
  insert into public.account_removals values(u,now()) on conflict do nothing;
  perform set_config('dofight.account_deletion','on',true);
  delete from public.fights where author_id=u;
  perform set_config('dofight.account_deletion','off',true);
  select coalesce(jsonb_agg(o.name),'[]') into result from storage.objects o
  where o.bucket_id='fight-screenshots' and
    (coalesce(to_jsonb(o)->>'owner_id',o.owner::text,split_part(o.name,'/',1))=u::text
      or exists(select from public.capture_cleanup where path=o.name and actor=u))
    and not exists(select from public.fight_screenshots where storage_path=o.name);
  return result;
end $$;

create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_block text;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.is_admin(v_uid) then
    v_block := public.site_write_block_code('general');
    if v_block is not null then raise exception '%', v_block; end if;
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text,0));
  if exists(select from storage.objects o where coalesce(to_jsonb(o)->>'owner_id',o.owner::text)=v_uid::text or (o.bucket_id='fight-screenshots' and (split_part(o.name,'/',1)=v_uid::text or exists(select from public.capture_cleanup where path=o.name and actor=v_uid)))) or exists(select from public.fight_screenshots s join public.fights f on f.id=s.fight_id where f.author_id=v_uid) then raise exception 'STORAGE_PENDING'; end if;
  perform set_config('dofight.account_deletion', 'on', true);
  update public.fight_reports set reporter_id = null where reporter_id = v_uid;
  delete from public.fights where author_id = v_uid;
  delete from public.profiles where id = v_uid;
  delete from auth.users where id = v_uid;
  perform set_config('dofight.account_deletion', 'off', true);
end;
$$;

create function public.removable_capture(p_name text) returns boolean language sql stable security definer set search_path = public as $$
 select auth.uid() is not null and (split_part(p_name,'/',1)=auth.uid()::text or public.is_admin()
   or exists(select from public.capture_cleanup where path=p_name and actor=auth.uid()))
   and not exists(select from public.fight_screenshots where storage_path=p_name)
$$;
create function public.can_stage_capture(p_name text) returns boolean language sql security definer set search_path = public as $$
 select split_part(p_name,'/',1)=auth.uid()::text and not public.is_banned(auth.uid())
 and p_name ~ '^[0-9a-f-]+/pending/[0-9a-f-]{36}\.(png|webp|jpg)$'
 and (select count(*) from storage.objects o where bucket_id='fight-screenshots'
   and o.name like auth.uid()::text||'/pending/%' and not exists(select from public.fight_screenshots where storage_path=o.name))<12
$$;
drop policy fight_screenshots_storage_read on storage.objects;
drop policy fight_screenshots_storage_delete on storage.objects;
create policy visible_capture on storage.objects for select to public using(bucket_id='fight-screenshots'
 and (exists(select from public.fight_screenshots where storage_path=name) or public.removable_capture(name)));
create policy remove_capture on storage.objects for delete to authenticated using(bucket_id='fight-screenshots' and public.removable_capture(name));
create policy prepare_capture on storage.objects for insert to authenticated with check(bucket_id='fight-screenshots' and public.can_stage_capture(name));

alter table public.fights add column revision uuid not null default gen_random_uuid();
grant select(revision) on public.fights to authenticated;
create function public.advance_revision() returns trigger language plpgsql set search_path = public as $$
begin new.revision:=gen_random_uuid(); return new; end $$;
create trigger advance_revision before update on public.fights for each row execute function public.advance_revision();

create or replace function public.validate_fight_screenshot() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op='UPDATE' and (new.storage_path<>old.storage_path or new.fight_id<>old.fight_id) then raise exception 'INVALID_SCREENSHOT_PATH'; end if;
  if tg_op='INSERT' then
    if split_part(new.storage_path,'/',1)<>auth.uid()::text or exists(select from public.capture_cleanup where path=new.storage_path) then raise exception 'INVALID_SCREENSHOT_PATH'; end if;
    if split_part(new.storage_path,'/',2)='pending' then
      perform 1 from storage.objects where bucket_id='fight-screenshots' and name=new.storage_path for update;
      if not found then raise exception 'INVALID_SCREENSHOT_PATH'; end if;
    elsif split_part(new.storage_path,'/',2)<>new.fight_id then raise exception 'INVALID_SCREENSHOT_PATH';
    end if;
    if (select count(*) from public.fight_screenshots where fight_id=new.fight_id)>=6 then raise exception 'SCREENSHOT_LIMIT'; end if;
  end if;
  return new;
end $$;

create function public.save_publication(p_fields jsonb,p_token uuid,p_revision uuid,p_images jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare
  u uuid:=auth.uid(); f text:=p_fields->>'p_fight_id'; previous text; item jsonb; rev uuid;
  a text[]:=array(select jsonb_array_elements_text(p_fields->'p_achievement_ids'));
  editing boolean:=f is not null;
begin
  if u is null or p_token is null then raise exception 'AUTH_REQUIRED'; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text,0));
  select fight into previous from public.publication_requests where actor=u and token=p_token;
  if found then
    -- Une relance réseau a pu préparer de nouveaux fichiers inutiles.
    insert into public.capture_cleanup(path,actor)
    select o.name,u from storage.objects o join jsonb_array_elements(p_images) i on i->>'path'=o.name
    where o.bucket_id='fight-screenshots' and o.name like u::text||'/pending/%'
      and not exists(select from public.fight_screenshots where storage_path=o.name)
    on conflict do nothing;
    return previous;
  end if;
  if editing then
    select revision into rev from public.fights where id=f and (author_id=u or public.is_admin()) for update;
    if not found or rev is distinct from p_revision then raise exception 'STALE_PUBLICATION'; end if;
    perform public.update_fight(f,p_fields->>'p_encounter_id',(p_fields->>'p_turns')::int,(p_fields->>'p_duration_seconds')::int,p_fields->>'p_video_url',p_fields->>'p_description',p_fields->>'p_game_version',p_fields->'p_participants',a);
  else
    f:=public.create_fight(p_fields->>'p_encounter_id',(p_fields->>'p_turns')::int,(p_fields->>'p_duration_seconds')::int,p_fields->>'p_video_url',p_fields->>'p_description',p_fields->>'p_game_version',p_fields->'p_participants',a);
  end if;
  if p_images is not null then
    if editing and exists(select from public.fights where id=f and author_id is distinct from u)
       and (exists(select from public.fight_screenshots s where s.fight_id=f and not exists(select from jsonb_array_elements(p_images) i where i->>'id'=s.id::text))
       or exists(select from jsonb_array_elements(p_images) i where i ? 'path')) then raise exception 'FORBIDDEN'; end if;
    if jsonb_array_length(p_images)>6 then raise exception 'SCREENSHOT_LIMIT'; end if;
    if not public.is_admin() and public.site_write_block_code('screenshots') is not null then raise exception 'SCREENSHOTS_SUSPENDED'; end if;
    delete from public.fight_screenshots s where s.fight_id=f and not exists(select from jsonb_array_elements(p_images) i where i->>'id'=s.id::text);
    update public.fight_screenshots set kind='autre' where fight_id=f and kind='fin_combat';
    for item in select value from jsonb_array_elements(p_images) loop
      if item ? 'id' then
        update public.fight_screenshots set kind=item->>'kind',caption=item->>'caption',position=(item->>'position')::int where fight_id=f and id=(item->>'id')::uuid;
        if not found then raise exception 'STALE_PUBLICATION'; end if;
      else
        if split_part(item->>'path','/',2)<>'pending' then raise exception 'INVALID_SCREENSHOT_PATH'; end if;
        insert into public.fight_screenshots(fight_id,storage_path,kind,caption,position) values(f,item->>'path',item->>'kind',item->>'caption',(item->>'position')::int);
      end if;
    end loop;
    if editing then
      update public.user_notifications set changes=array_append(changes,'screenshots') where fight_id=f and type='fight_updated' and xmin=pg_current_xact_id()::xid;
      if not found then perform public.notify_fight_screenshots(f); end if;
    end if;
  end if;
  insert into public.publication_requests values(u,p_token,f);
  return f;
end $$;

create function public.moderate_capture(p_fight text,p_capture uuid,p_reason text) returns text language plpgsql security definer set search_path = public as $$
declare path text;
begin
  if auth.uid() is null or public.is_admin() is not true then raise exception 'FORBIDDEN'; end if;
  update public.fights set revision=gen_random_uuid() where id=p_fight;
  delete from public.fight_screenshots where fight_id=p_fight and id=p_capture returning storage_path into path;
  if not found then raise exception 'NOT_FOUND'; end if;
  insert into public.capture_moderation values(p_capture,p_fight,auth.uid(),p_reason,now());
  return path;
end $$;
-- Le retrait d’une image par un tiers passe obligatoirement par moderate_capture.
alter policy fight_screenshots_delete_own on public.fight_screenshots using (
  exists(select from public.fights f where f.id=fight_id and f.author_id=auth.uid())
);
create function public.capture_health() returns boolean language sql stable security definer set search_path = public as $$
 select exists(select from storage.buckets where id='fight-screenshots')
 and not exists(select from public.fight_screenshots s where not exists(select from storage.objects o where o.bucket_id='fight-screenshots' and o.name=s.storage_path))
 and not exists(select from storage.objects o where bucket_id='fight-screenshots' and created_at<now()-interval '24 hours'
   and not exists(select from public.fight_screenshots where storage_path=o.name))
 and not exists(select from public.capture_cleanup where queued_at<now()-interval '24 hours')
 and not exists(select from public.account_removals where requested_at<now()-interval '24 hours')
$$;
revoke all on function public.advance_revision(),public.guard_account_write(),public.track_capture_cleanup(),public.consume_write_budget(integer),public.begin_account_deletion(),public.can_stage_capture(text),public.removable_capture(text),public.save_publication(jsonb,uuid,uuid,jsonb),public.moderate_capture(text,uuid,text),public.capture_health() from public,anon,authenticated;
grant execute on function public.consume_write_budget(integer),public.begin_account_deletion(),public.can_stage_capture(text),public.save_publication(jsonb,uuid,uuid,jsonb),public.moderate_capture(text,uuid,text) to authenticated;
grant execute on function public.removable_capture(text),public.capture_health() to anon,authenticated;
commit;
