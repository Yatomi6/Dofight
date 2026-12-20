begin;

-- 1. Avatar Discord public des profils, synchronisé automatiquement depuis Discord.
alter table public.profiles add column if not exists avatar_url text;

alter table public.profiles drop constraint if exists profiles_avatar_url_check;
alter table public.profiles add constraint profiles_avatar_url_check
  check (
    avatar_url is null
    or (char_length(avatar_url) between 10 and 500 and avatar_url ~ '^https://cdn\.discordapp\.com/[^[:space:]]+$')
  );

create or replace function public.discord_avatar_url(p_meta jsonb)
returns text
language sql
immutable
set search_path = public
as $$
  select case
    when candidate is null then null
    when char_length(candidate) between 10 and 500
      and candidate ~ '^https://cdn\.discordapp\.com/[^[:space:]]+$'
    then candidate
    else null
  end
  from (
    select nullif(btrim(coalesce(
      nullif(btrim(p_meta->>'avatar_url'), ''),
      nullif(btrim(p_meta->>'picture'), ''),
      ''
    )), '') as candidate
  ) values_source;
$$;
revoke all on function public.discord_avatar_url(jsonb) from public, anon, authenticated;

-- Remplit l'avatar à la création et à chaque modification du profil.
create or replace function public.fill_profile_avatar()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_avatar text;
begin
  select public.discord_avatar_url(u.raw_user_meta_data)
  into v_avatar
  from auth.users u
  where u.id = new.id;
  new.avatar_url := v_avatar;
  return new;
end;
$$;
revoke all on function public.fill_profile_avatar() from public, anon, authenticated;

-- Met à jour l'avatar du profil quand Discord modifie les métadonnées du compte.
create or replace function public.sync_profile_avatar_from_auth()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_avatar text;
begin
  v_avatar := public.discord_avatar_url(new.raw_user_meta_data);
  update public.profiles
  set avatar_url = v_avatar
  where id = new.id
    and avatar_url is distinct from v_avatar;
  return new;
end;
$$;
revoke all on function public.sync_profile_avatar_from_auth() from public, anon, authenticated;

-- Rattrape les profils existants.
update public.profiles p
set avatar_url = public.discord_avatar_url(u.raw_user_meta_data)
from auth.users u
where u.id = p.id
  and p.avatar_url is distinct from public.discord_avatar_url(u.raw_user_meta_data);

drop trigger if exists fill_profile_avatar on public.profiles;
create trigger fill_profile_avatar
before insert or update on public.profiles
for each row execute function public.fill_profile_avatar();

drop trigger if exists sync_profile_avatar_from_auth on auth.users;
create trigger sync_profile_avatar_from_auth
after insert or update of raw_user_meta_data on auth.users
for each row execute function public.sync_profile_avatar_from_auth();

-- L'avatar public reste lisible par les visiteurs (comme le pseudo et la bio).
grant select (avatar_url) on public.profiles to anon, authenticated;

-- 2. Vue publique des combats : ajoute l'avatar de l'auteur.
create or replace view public.fight_catalogue
with (security_invoker = true) as
select
  f.id,
  e.title,
  e.kind,
  e.level,
  f.turns,
  f.description,
  coalesce((
    select array_agg(c.name order by p.position)
    from public.fight_participants p
    join public.classes c on c.id = p.class_id
    where p.fight_id = f.id
  ), '{}'::text[]) as team,
  coalesce((
    select array_agg(b.name order by b.name)
    from public.bosses b
    where b.encounter_id = e.id
  ), '{}'::text[]) as bosses,
  coalesce((
    select array_agg(a.name order by a.name)
    from public.fight_achievements fa
    join public.achievements a on a.id = fa.achievement_id
    where fa.fight_id = f.id and a.encounter_id = e.id
  ), '{}'::text[]) as achievements,
  f.created_at,
  f.duration_seconds,
  coalesce((
    select jsonb_agg(jsonb_build_object('class_id', c.id, 'name', c.name, 'level', p.level, 'stuff', p.stuff, 'image', c.image) order by p.position)
    from public.fight_participants p
    join public.classes c on c.id = p.class_id
    where p.fight_id = f.id
  ), '[]'::jsonb) as participants,
  f.video_url,
  e.id as encounter_id,
  coalesce((
    select jsonb_agg(jsonb_build_object('name', b.name, 'image', b.image) order by b.name)
    from public.bosses b
    where b.encounter_id = e.id
  ), '[]'::jsonb) as boss_details,
  f.author_id,
  pr.display_name as author_name,
  coalesce((
    select jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name, 'image', a.image) order by a.name)
    from public.fight_achievements fa
    join public.achievements a on a.id = fa.achievement_id
    where fa.fight_id = f.id and a.encounter_id = e.id
  ), '[]'::jsonb) as achievement_details,
  public.search_norm(e.title || ' ' || coalesce((
    select string_agg(b.name, ' ' order by b.name)
    from public.bosses b
    where b.encounter_id = e.id
  ), '')) as search_text,
  (select count(*) from public.fight_participants p where p.fight_id = f.id)::integer as group_size,
  coalesce((select min(p.level) from public.fight_participants p where p.fight_id = f.id)::integer, 0) as min_level,
  coalesce((select max(p.level) from public.fight_participants p where p.fight_id = f.id)::integer, 0) as max_level,
  public.search_norm(pr.display_name) as author_search,
  coalesce(bc.badge_count, 0) as badge_count,
  pr.avatar_url as author_avatar_url
from public.fights f
join public.encounters e on e.id = f.encounter_id
left join public.profiles pr on pr.id = f.author_id
left join (
  select b.value ->> 'fight_id' as fight_id, count(*)::integer as badge_count
  from jsonb_array_elements(public.get_all_dungeon_badges()) b(value)
  group by b.value ->> 'fight_id'
) bc on bc.fight_id = f.id
where f.published;

grant select on public.fight_catalogue to anon, authenticated;

-- 3. Palmarès des contributeurs : ajoute l'avatar de l'auteur.
drop function if exists public.get_contributor_leaderboard(text);

create function public.get_contributor_leaderboard(p_period text default 'week')
returns table(
  rank_position bigint,
  author_id uuid,
  display_name text,
  author_avatar_url text,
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
      pr.avatar_url as author_avatar_url,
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
    group by pf.author_id, pr.display_name, pr.avatar_url
  )
  select row_number() over (
      order by fight_count desc, favorite_count desc, achievement_count desc,
        total_duration_seconds desc, display_name asc, author_id asc
    )::bigint as rank_position,
    author_id, display_name, author_avatar_url, fight_count, dungeon_count, achievement_count,
    favorite_count, total_duration_seconds
  from per_author
  order by rank_position;
$$;
revoke all on function public.get_contributor_leaderboard(text) from public;
grant execute on function public.get_contributor_leaderboard(text) to anon, authenticated;

-- 4. Badges de donjon : ajoute l'avatar de l'auteur dans chaque record.
create or replace function public.get_dungeon_badges(p_encounter_id text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with target as (
    select e.id
    from public.encounters e
    where e.id = p_encounter_id
      and e.kind = 'Donjon'
  ),
  fight_rows as (
    select
      f.id as fight_id,
      f.duration_seconds,
      f.turns,
      f.created_at,
      f.author_id,
      pr.display_name as author_name,
      pr.avatar_url as author_avatar_url,
      (select count(*) from public.fight_participants p where p.fight_id = f.id)::int as group_size,
      coalesce((select min(p.level) from public.fight_participants p where p.fight_id = f.id), 0)::int as min_level,
      coalesce((select max(p.level) from public.fight_participants p where p.fight_id = f.id), 0)::int as max_level,
      coalesce((
        select jsonb_agg(c.name order by p.position)
        from public.fight_participants p
        join public.classes c on c.id = p.class_id
        where p.fight_id = f.id
      ), '[]'::jsonb) as team
    from public.fights f
    join target t on t.id = f.encounter_id
    left join public.profiles pr on pr.id = f.author_id
    where f.published
  ),
  fight_badges as (
    select
      fr.*,
      jsonb_build_object(
        'fight_id', fr.fight_id,
        'duration_seconds', fr.duration_seconds,
        'turns', fr.turns,
        'group_size', fr.group_size,
        'min_level', fr.min_level,
        'max_level', fr.max_level,
        'team', fr.team,
        'created_at', fr.created_at,
        'author_id', fr.author_id,
        'author_name', fr.author_name,
        'author_avatar_url', fr.author_avatar_url
      ) as badge
    from fight_rows fr
  ),
  general_fastest as (
    select badge from fight_badges
    order by duration_seconds, turns, created_at, fight_id
    limit 1
  ),
  general_fastest_solo as (
    select badge from fight_badges
    where group_size = 1
    order by duration_seconds, turns, created_at, fight_id
    limit 1
  ),
  general_lowest_solo as (
    select badge from fight_badges
    where group_size = 1
    order by min_level, turns, created_at, fight_id
    limit 1
  ),
  general_fewest_turns_solo as (
    select badge from fight_badges
    where group_size = 1
    order by turns, duration_seconds, created_at, fight_id
    limit 1
  ),
  general_fewest_turns_group as (
    select badge from fight_badges
    where group_size > 1
    order by turns, duration_seconds, created_at, fight_id
    limit 1
  ),
  class_fastest as (
    select
      fp.class_id,
      c.name as class_name,
      c.image as class_image,
      (array_agg(fb.badge order by fb.duration_seconds, fb.turns, fb.created_at, fb.fight_id))[1] as badge
    from fight_badges fb
    join (select distinct fight_id, class_id from public.fight_participants) fp on fp.fight_id = fb.fight_id
    join public.classes c on c.id = fp.class_id
    where fb.group_size = 1
    group by fp.class_id, c.name, c.image
  ),
  class_lowest as (
    select
      fp.class_id,
      c.name as class_name,
      c.image as class_image,
      (array_agg(fb.badge order by fb.min_level, fb.turns, fb.created_at, fb.fight_id))[1] as badge
    from fight_badges fb
    join (select distinct fight_id, class_id from public.fight_participants) fp on fp.fight_id = fb.fight_id
    join public.classes c on c.id = fp.class_id
    where fb.group_size = 1
    group by fp.class_id, c.name, c.image
  ),
  class_fewest_turns as (
    select
      fp.class_id,
      c.name as class_name,
      c.image as class_image,
      (array_agg(fb.badge order by fb.turns, fb.duration_seconds, fb.created_at, fb.fight_id))[1] as badge
    from fight_badges fb
    join (select distinct fight_id, class_id from public.fight_participants) fp on fp.fight_id = fb.fight_id
    join public.classes c on c.id = fp.class_id
    where fb.group_size = 1
    group by fp.class_id, c.name, c.image
  ),
  class_badges as (
    select
      coalesce(cf.class_id, cl.class_id, ct.class_id) as class_id,
      coalesce(cf.class_name, cl.class_name, ct.class_name) as class_name,
      coalesce(cf.class_image, cl.class_image, ct.class_image) as class_image,
      cf.badge as fastest,
      cl.badge as lowest_level,
      ct.badge as fewest_turns
    from class_fastest cf
    full join class_lowest cl on cl.class_id = cf.class_id
    full join class_fewest_turns ct on ct.class_id = coalesce(cf.class_id, cl.class_id)
  )
  select jsonb_build_object(
    'general', jsonb_build_object(
      'fastest', (select badge from general_fastest),
      'fastest_solo', (select badge from general_fastest_solo),
      'lowest_level_solo', (select badge from general_lowest_solo),
      'fewest_turns_solo', (select badge from general_fewest_turns_solo),
      'fewest_turns_group', (select badge from general_fewest_turns_group)
    ),
    'classes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'class_id', class_id,
        'class_name', class_name,
        'class_image', class_image,
        'fastest', fastest,
        'lowest_level', lowest_level,
        'fewest_turns', fewest_turns
      ) order by class_name, class_id)
      from class_badges
    ), '[]'::jsonb)
  );
$$;
revoke all on function public.get_dungeon_badges(text) from public;
grant execute on function public.get_dungeon_badges(text) to anon, authenticated;

-- 5. Administration : ajoute l'avatar aux comptes listés (toujours sans adresse e-mail).
drop function if exists public.admin_list_users();

create function public.admin_list_users()
returns table (
  id uuid,
  display_name text,
  avatar_url text,
  created_at timestamptz,
  publications bigint,
  banned boolean,
  ban_reason text,
  admin boolean
)
language plpgsql
stable
security definer
set search_path = public, auth
as $$
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  return query
    select u.id,
      p.display_name,
      p.avatar_url,
      u.created_at,
      (select count(*) from public.fights f where f.author_id = u.id)::bigint,
      exists (select 1 from public.banned_users b where b.user_id = u.id),
      (select b.reason from public.banned_users b where b.user_id = u.id limit 1),
      exists (select 1 from public.admin_users a where a.id = u.id)
    from auth.users u
    left join public.profiles p on p.id = u.id
    order by u.created_at desc;
end;
$$;

comment on function public.admin_list_users() is 'Comptes Dofight pour l’administration, avec avatar Discord, sans adresse e-mail.';

revoke all on function public.admin_list_users() from public, anon;
grant execute on function public.admin_list_users() to authenticated;

commit;
