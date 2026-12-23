begin;
-- Le membre ne voit que la date de sa propre demande. Pas d’écriture directe.
grant select(user_id,requested_at) on public.account_removals to authenticated;
create policy own_pending on public.account_removals for select to authenticated
  using(user_id=(select auth.uid()));
-- Seule la transaction save_publication peut annoncer une modification de captures.
revoke execute on function public.notify_fight_screenshots(text) from authenticated;
create function public.can_submit_capture() returns boolean language sql stable security definer set search_path = public as $$
 select auth.uid() is not null and not public.is_banned(auth.uid())
$$;
revoke all on function public.can_submit_capture() from public,anon,authenticated;
grant execute on function public.can_submit_capture() to authenticated;
create policy no_suspended_upload on storage.objects as restrictive for insert to authenticated
  with check(bucket_id<>'fight-screenshots' or public.can_submit_capture());
create policy no_suspended_capture on public.fight_screenshots as restrictive for insert to authenticated
  with check(public.can_submit_capture());
create policy no_suspended_edit on public.fight_screenshots as restrictive for update to authenticated
  using(public.can_submit_capture());
-- Le job quotidien existant couvre les deux historiques.
create or replace function public.delete_expired_admin_audit_log() returns void
language sql security definer set search_path = public as $$
  delete from public.admin_audit_log where created_at < now() - interval '12 months';
  delete from public.capture_moderation where removed_at < now() - interval '12 months';
  delete from public.write_budget where started < now() - interval '24 hours';
$$;
commit;
