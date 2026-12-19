begin;

-- Purge quotidienne des journaux d'administration de plus de 12 mois.
create extension if not exists pg_cron;

drop trigger if exists purge_expired_admin_audit_log on public.admin_audit_log;
drop function if exists public.purge_expired_admin_audit_log();

create or replace function public.delete_expired_admin_audit_log()
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.admin_audit_log where created_at < now() - interval '12 months';
$$;
revoke all on function public.delete_expired_admin_audit_log() from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job where jobname = 'purge-expired-admin-audit-log';
select cron.schedule(
  'purge-expired-admin-audit-log',
  '15 3 * * *',
  'select public.delete_expired_admin_audit_log();'
);

delete from public.admin_audit_log where created_at < now() - interval '12 months';

commit;
