begin;

-- Politique de confidentialité : les journaux d'administration sont conservés 12 mois.
create or replace function public.purge_expired_admin_audit_log()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.admin_audit_log where created_at < now() - interval '12 months';
  return null;
end;
$$;
revoke all on function public.purge_expired_admin_audit_log() from public, anon, authenticated;

drop trigger if exists purge_expired_admin_audit_log on public.admin_audit_log;
create trigger purge_expired_admin_audit_log
after insert on public.admin_audit_log
for each statement
execute function public.purge_expired_admin_audit_log();

delete from public.admin_audit_log where created_at < now() - interval '12 months';

commit;
