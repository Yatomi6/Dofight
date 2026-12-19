begin;

-- 1. Borne la fenêtre de la chronologie pour utiliser l'index des publications.
create or replace function public.get_publication_timeline(p_months integer default 12)
returns table(month text, count bigint)
language sql
stable
security definer
set search_path = public
as $$
  with params as (
    select greatest(1, least(36, coalesce(p_months, 12))) as months
  ),
  bounds as (
    select
      (date_trunc('month', (now() at time zone 'Europe/Paris')) - make_interval(months => p.months - 1))::date as start_month,
      date_trunc('month', (now() at time zone 'Europe/Paris'))::date as end_month
    from params p
  ),
  month_series as (
    select generate_series(b.start_month, b.end_month, interval '1 month')::date as month_start
    from bounds b
  ),
  counts as (
    select date_trunc('month', (f.created_at at time zone 'Europe/Paris'))::date as month_start,
      count(*)::bigint as count
    from public.fights f
    join public.encounters e on e.id = f.encounter_id and e.kind = 'Donjon'
    cross join bounds b
    where f.published
      and f.created_at >= (b.start_month::timestamp at time zone 'Europe/Paris')
      and f.created_at < ((b.end_month + interval '1 month') at time zone 'Europe/Paris')
    group by 1
  )
  select to_char(ms.month_start, 'YYYY-MM') as month, coalesce(c.count, 0)::bigint as count
  from month_series ms
  left join counts c on c.month_start = ms.month_start
  order by ms.month_start;
$$;
revoke all on function public.get_publication_timeline(integer) from public;
grant execute on function public.get_publication_timeline(integer) to anon, authenticated;

-- 2. Trace dans le journal d'audit les modifications admin des contributions guides.
drop trigger if exists audit_guide_entries on public.guide_entries;
create trigger audit_guide_entries after insert or update or delete on public.guide_entries
  for each row execute function public.log_admin_change();

commit;
