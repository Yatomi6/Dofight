begin;

-- 1. Conseils communautaires et ressources externes par donjon, classe ou succès.
create table if not exists public.guide_entries (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('dungeon', 'class', 'achievement')),
  target_id text not null check (char_length(target_id) between 1 and 120),
  kind text not null check (kind in ('tip', 'resource')),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  body text not null default '' check (char_length(body) <= 2000),
  url text check (url is null or (char_length(url) between 10 and 500 and url ~* '^https?://[^/?#@[:space:]]+([/?#][^[:space:]]*)?$')),
  author_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint guide_entries_shape check (
    (kind = 'tip' and char_length(btrim(body)) between 10 and 2000 and url is null)
    or (kind = 'resource' and url is not null)
  )
);
create index if not exists guide_entries_target_idx on public.guide_entries (target_type, target_id, created_at desc);
create index if not exists guide_entries_author_idx on public.guide_entries (author_id, created_at desc);

alter table public.guide_entries enable row level security;
revoke all on public.guide_entries from anon, authenticated;
grant select on public.guide_entries to anon, authenticated;
grant insert, delete on public.guide_entries to authenticated;
drop policy if exists guide_entries_read on public.guide_entries;
create policy guide_entries_read on public.guide_entries for select to anon, authenticated using (true);
drop policy if exists guide_entries_insert_own on public.guide_entries;
create policy guide_entries_insert_own on public.guide_entries for insert to authenticated
  with check (author_id = (select auth.uid()));
drop policy if exists guide_entries_delete_own on public.guide_entries;
create policy guide_entries_delete_own on public.guide_entries for delete to authenticated
  using (author_id = (select auth.uid()) or public.is_admin());

create or replace function public.prepare_guide_entry()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or new.author_id is distinct from v_uid then raise exception 'AUTH_REQUIRED'; end if;
  if public.is_banned(v_uid) then raise exception 'BANNED'; end if;
  new.title := btrim(new.title);
  new.body := btrim(coalesce(new.body, ''));
  new.url := nullif(btrim(coalesce(new.url, '')), '');
  if new.target_type = 'dungeon' then
    if not exists (select 1 from public.encounters e where e.id = new.target_id and e.kind = 'Donjon') then
      raise exception 'TARGET_NOT_FOUND';
    end if;
  elsif new.target_type = 'class' then
    if not exists (select 1 from public.classes c where c.id = new.target_id) then raise exception 'TARGET_NOT_FOUND'; end if;
  elsif new.target_type = 'achievement' then
    if not exists (select 1 from public.achievements a where a.id = new.target_id) then raise exception 'TARGET_NOT_FOUND'; end if;
  else
    raise exception 'TARGET_NOT_FOUND';
  end if;
  if (select count(*) from public.guide_entries ge
      where ge.author_id = new.author_id and ge.target_type = new.target_type and ge.target_id = new.target_id) >= 10 then
    raise exception 'RATE_TARGET';
  end if;
  if (select count(*) from public.guide_entries ge
      where ge.author_id = new.author_id and ge.created_at > now() - interval '24 hours') >= 20 then
    raise exception 'RATE_DAILY';
  end if;
  return new;
end;
$$;
revoke all on function public.prepare_guide_entry() from public, anon, authenticated;
drop trigger if exists prepare_guide_entry on public.guide_entries;
create trigger prepare_guide_entry before insert on public.guide_entries
  for each row execute function public.prepare_guide_entry();

-- 2. Palmarès des contributeurs (7 derniers jours, 30 derniers jours, 12 derniers mois, tout temps).
create or replace function public.get_contributor_leaderboard(p_period text default 'week')
returns table(
  rank_position bigint,
  author_id uuid,
  display_name text,
  fight_count bigint,
  dungeon_count bigint,
  achievement_count bigint,
  favorite_count bigint,
  total_duration_seconds bigint
)
language sql
stable
security definer
set search_path = public
as $$
  with params as (
    select case p_period
      when 'week' then now() - interval '7 days'
      when 'month' then now() - interval '30 days'
      when 'year' then now() - interval '365 days'
      when 'all' then '-infinity'::timestamptz
      else null
    end as since
  ),
  period_fights as (
    select f.id, f.author_id, f.encounter_id, f.duration_seconds
    from public.fights f
    join public.encounters e on e.id = f.encounter_id and e.kind = 'Donjon'
    cross join params p
    where f.published
      and f.author_id is not null
      and p.since is not null
      and f.created_at >= p.since
  ),
  per_author as (
    select pf.author_id,
      pr.display_name,
      count(*)::bigint as fight_count,
      count(distinct pf.encounter_id)::bigint as dungeon_count,
      (select count(distinct fa.achievement_id)::bigint
        from public.fight_achievements fa
        join period_fights pf2 on pf2.id = fa.fight_id
        where pf2.author_id = pf.author_id) as achievement_count,
      (select count(*)::bigint
        from public.fight_favorites ff
        join period_fights pf2 on pf2.id = ff.fight_id
        where pf2.author_id = pf.author_id) as favorite_count,
      sum(pf.duration_seconds)::bigint as total_duration_seconds
    from period_fights pf
    join public.profiles pr on pr.id = pf.author_id
    group by pf.author_id, pr.display_name
  )
  select row_number() over (
      order by fight_count desc, favorite_count desc, achievement_count desc,
        total_duration_seconds desc, display_name asc, author_id asc
    )::bigint as rank_position,
    author_id, display_name, fight_count, dungeon_count, achievement_count,
    favorite_count, total_duration_seconds
  from per_author
  order by rank_position;
$$;
revoke all on function public.get_contributor_leaderboard(text) from public;
grant execute on function public.get_contributor_leaderboard(text) to anon, authenticated;

-- 3. Évolution mensuelle des publications (1 à 36 mois, mois sans publication à zéro).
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
    where f.published
    group by 1
  )
  select to_char(ms.month_start, 'YYYY-MM') as month, coalesce(c.count, 0)::bigint as count
  from month_series ms
  left join counts c on c.month_start = ms.month_start
  order by ms.month_start;
$$;
revoke all on function public.get_publication_timeline(integer) from public;
grant execute on function public.get_publication_timeline(integer) to anon, authenticated;

-- 4. Index paginé et recherchable des succès des donjons publics.
create or replace function public.list_public_achievements(p_query text default '', p_limit integer default 60, p_offset integer default 0)
returns table(id text, encounter_id text, name text, image text, encounter_title text, total_count bigint)
language sql
stable
security definer
set search_path = public
as $$
  with needle as (
    select public.search_norm(btrim(coalesce(p_query, ''))) as q
  ),
  filtered as (
    select a.id, a.encounter_id, a.name, a.image, e.title as encounter_title
    from public.achievements a
    join public.encounters e on e.id = a.encounter_id and e.kind = 'Donjon'
    cross join needle n
    where n.q = ''
      or public.search_norm(a.name) like '%' || n.q || '%'
      or public.search_norm(e.title) like '%' || n.q || '%'
  )
  select f.id, f.encounter_id, f.name, f.image, f.encounter_title,
    count(*) over()::bigint as total_count
  from filtered f
  order by f.encounter_title, f.name, f.id
  limit least(greatest(coalesce(p_limit, 60), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
$$;
revoke all on function public.list_public_achievements(text, integer, integer) from public;
grant execute on function public.list_public_achievements(text, integer, integer) to anon, authenticated;

create or replace function public.count_public_achievements(p_query text default '')
returns bigint
language sql
stable
security definer
set search_path = public
as $$
  with needle as (
    select public.search_norm(btrim(coalesce(p_query, ''))) as q
  )
  select count(*)::bigint
  from public.achievements a
  join public.encounters e on e.id = a.encounter_id and e.kind = 'Donjon'
  cross join needle n
  where n.q = ''
    or public.search_norm(a.name) like '%' || n.q || '%'
    or public.search_norm(e.title) like '%' || n.q || '%';
$$;
revoke all on function public.count_public_achievements(text) from public;
grant execute on function public.count_public_achievements(text) to anon, authenticated;

commit;
