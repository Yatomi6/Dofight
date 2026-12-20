begin;

-- 1. Accélère l’agrégation des publications sur 24 heures, 30 jours et 365 jours.
create index if not exists fights_published_created_at_idx on public.fights (created_at) where published;

-- 2. Activité des publications sur 24 h (heures UTC réelles), 30 j ou 365 j (jours Europe/Paris).
--    Chaque intervalle sans publication est renvoyé avec un compteur à zéro.
create or replace function public.get_publication_activity(p_range text default '30d')
returns table(bucket_start timestamptz, count bigint)
language sql
stable
security definer
set search_path = public
as $$
  with params as (
    select case p_range
      when '24h' then '24h'
      when '365d' then '365d'
      else '30d'
    end as range_key
  ),
  hour_bounds as (
    select
      date_trunc('hour', (now() at time zone 'UTC')) - interval '23 hours' as start_bucket,
      date_trunc('hour', (now() at time zone 'UTC')) as end_bucket
    from params
    where range_key = '24h'
  ),
  hour_series as (
    select generate_series(b.start_bucket, b.end_bucket, interval '1 hour') as bucket_utc
    from hour_bounds b
  ),
  hour_counts as (
    select date_trunc('hour', (f.created_at at time zone 'UTC')) as bucket_utc,
      count(*)::bigint as count
    from public.fights f
    join public.encounters e on e.id = f.encounter_id and e.kind = 'Donjon'
    cross join hour_bounds b
    where f.published
      and f.created_at >= (b.start_bucket at time zone 'UTC')
      and f.created_at < ((b.end_bucket + interval '1 hour') at time zone 'UTC')
    group by 1
  ),
  local_now as (
    select date_trunc('day', (now() at time zone 'Europe/Paris')) as current_day
  ),
  day_bounds as (
    select
      ln.current_day - make_interval(days => case p.range_key when '365d' then 364 else 29 end) as start_day,
      ln.current_day as end_day
    from params p
    cross join local_now ln
    where p.range_key <> '24h'
  ),
  day_series as (
    select generate_series(b.start_day, b.end_day, interval '1 day') as bucket_local
    from day_bounds b
  ),
  day_counts as (
    select date_trunc('day', (f.created_at at time zone 'Europe/Paris')) as bucket_local,
      count(*)::bigint as count
    from public.fights f
    join public.encounters e on e.id = f.encounter_id and e.kind = 'Donjon'
    cross join day_bounds b
    where f.published
      and f.created_at >= (b.start_day at time zone 'Europe/Paris')
      and f.created_at < ((b.end_day + interval '1 day') at time zone 'Europe/Paris')
    group by 1
  )
  select (hs.bucket_utc at time zone 'UTC') as bucket_start, coalesce(hc.count, 0)::bigint as count
  from hour_series hs
  left join hour_counts hc on hc.bucket_utc = hs.bucket_utc
  union all
  select (ds.bucket_local at time zone 'Europe/Paris') as bucket_start, coalesce(dc.count, 0)::bigint as count
  from day_series ds
  left join day_counts dc on dc.bucket_local = ds.bucket_local
  order by bucket_start;
$$;
revoke all on function public.get_publication_activity(text) from public;
grant execute on function public.get_publication_activity(text) to anon, authenticated;

commit;
