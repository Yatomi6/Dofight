begin;
-- Une identité supprimée peut encore présenter un JWT non expiré.
create function public.can_contribute() returns boolean language sql stable security definer
set search_path = public as $$
  select exists(select from auth.users where id=auth.uid())
     and not public.is_banned(auth.uid())
     and not exists(select from public.account_removals where user_id=auth.uid())
$$;
revoke all on function public.can_contribute() from public,anon,authenticated;
grant execute on function public.can_contribute() to authenticated;

create or replace function public.is_admin(p_uid uuid) returns boolean language sql stable security definer
set search_path = public as $$
  select exists(select from public.admin_users where id=p_uid)
     and not public.is_banned(p_uid)
     and not exists(select from public.account_removals where user_id=p_uid)
$$;
create or replace function public.is_admin() returns boolean language sql stable security definer
set search_path = public as $$ select public.is_admin(auth.uid()) $$;
alter policy admin_self_read on public.admin_users using (id=auth.uid() and public.is_admin());

-- La suspension bloque la diffusion publique. Conserver lecture, favoris, export et retrait.
do $$ declare t text;
begin
  foreach t in array array['profiles','fight_reports','fight_timestamps','guide_entries'] loop
    execute format('create policy contribution_insert on public.%I as restrictive for insert to authenticated with check ((select public.can_contribute()))',t);
  end loop;
  foreach t in array array['profiles','fight_timestamps'] loop
    execute format('create policy contribution_update on public.%I as restrictive for update to authenticated using ((select public.can_contribute()))',t);
  end loop;
end $$;

-- Seule save_publication peut introduire des références ou remplacer le manifeste.
-- Les fichiers historiques restent lisibles. Un nouveau dépôt doit passer par pending/.
drop policy fight_screenshots_storage_insert on storage.objects;
revoke execute on function public.can_upload_fight_screenshot(text) from authenticated;
revoke insert,update on public.fight_screenshots from authenticated;
create or replace function public.can_submit_capture() returns boolean language sql stable security definer
set search_path = public as $$ select public.can_contribute() $$;

-- Le retrait d’une image isolée doit aussi invalider les formulaires déjà ouverts.
create function public.invalidate_capture_revision() returns trigger language plpgsql security definer
set search_path = public as $$
begin
  if current_setting('dofight.account_deletion',true) is distinct from 'on' then
    update public.fights set revision=gen_random_uuid() where id=old.fight_id;
  end if;
  return old;
end $$;
revoke all on function public.invalidate_capture_revision() from public,anon,authenticated;
create trigger capture_revision after delete on public.fight_screenshots
for each row execute function public.invalidate_capture_revision();

-- Vérifier le schéma effectivement utilisé, sans exposer de détails sur le stockage.
create function public.phase_b_health() returns boolean language sql stable security definer
set search_path = public as $$
  select exists(select from storage.buckets where id='fight-screenshots' and not public)
    and to_regprocedure('public.save_publication(jsonb,uuid,uuid,jsonb)') is not null
    and not has_table_privilege('authenticated','public.fight_screenshots','insert')
    and public.capture_health()
$$;
revoke all on function public.phase_b_health() from public,anon,authenticated;
grant execute on function public.phase_b_health() to anon,authenticated;
commit;
