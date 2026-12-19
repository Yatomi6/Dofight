begin;

-- 1. Signalements : plusieurs motifs par signalement.
alter table public.fight_reports add column if not exists reasons text[] not null default '{}'::text[];
update public.fight_reports
set reasons = case reason
  when 'insulte' then array['harcelement']::text[]
  when 'erreur' then array['erreur_donnees']::text[]
  else array[reason]::text[]
end
where cardinality(reasons) = 0;
alter table public.fight_reports drop constraint if exists fight_reports_reasons_check;
alter table public.fight_reports add constraint fight_reports_reasons_check check (
  cardinality(reasons) between 1 and 7
  and reasons <@ array['erreur_donnees', 'hors_sujet', 'contenu_inapproprie', 'spam', 'harcelement', 'contenu_illegal', 'autre']::text[]
);

-- 2. Favoris des utilisateurs (compteur public via RPC, liste réservée à son auteur).
create table if not exists public.fight_favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  fight_id text not null references public.fights(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, fight_id)
);
alter table public.fight_favorites enable row level security;
revoke all on public.fight_favorites from anon, authenticated;
grant select, insert, delete on public.fight_favorites to authenticated;
drop policy if exists fight_favorites_select_own on public.fight_favorites;
create policy fight_favorites_select_own on public.fight_favorites for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists fight_favorites_insert_own on public.fight_favorites;
create policy fight_favorites_insert_own on public.fight_favorites for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.fights f where f.id = fight_id and f.published)
  );
drop policy if exists fight_favorites_delete_own on public.fight_favorites;
create policy fight_favorites_delete_own on public.fight_favorites for delete to authenticated
  using (user_id = (select auth.uid()));
create index if not exists fight_favorites_fight_idx on public.fight_favorites (fight_id);
create index if not exists fight_favorites_user_created_idx on public.fight_favorites (user_id, created_at desc);

create or replace function public.get_fight_favorite_count(p_fight_id text)
returns bigint
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::bigint
  from public.fight_favorites ff
  join public.fights f on f.id = ff.fight_id
  where ff.fight_id = p_fight_id and f.published;
$$;
revoke all on function public.get_fight_favorite_count(text) from public, anon;
grant execute on function public.get_fight_favorite_count(text) to anon, authenticated;

-- 3. Temps forts communautaires sur les vidéos.
create table if not exists public.fight_timestamps (
  id uuid primary key default gen_random_uuid(),
  fight_id text not null references public.fights(id) on delete cascade,
  author_id uuid references auth.users(id) on delete set null,
  label text not null check (char_length(btrim(label)) between 1 and 80),
  seconds integer not null check (seconds >= 0 and seconds <= 86400),
  created_at timestamptz not null default now()
);
alter table public.fight_timestamps enable row level security;
revoke all on public.fight_timestamps from anon, authenticated;
grant select on public.fight_timestamps to anon, authenticated;
grant insert, delete on public.fight_timestamps to authenticated;
drop policy if exists fight_timestamps_public_read on public.fight_timestamps;
create policy fight_timestamps_public_read on public.fight_timestamps for select to anon, authenticated
  using (exists (select 1 from public.fights f where f.id = fight_id and f.published));
drop policy if exists fight_timestamps_insert_own on public.fight_timestamps;
create policy fight_timestamps_insert_own on public.fight_timestamps for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and exists (select 1 from public.fights f where f.id = fight_id and f.published)
  );
drop policy if exists fight_timestamps_delete_own on public.fight_timestamps;
create policy fight_timestamps_delete_own on public.fight_timestamps for delete to authenticated
  using (author_id = (select auth.uid()));
create index if not exists fight_timestamps_fight_idx on public.fight_timestamps (fight_id, seconds, created_at);
create index if not exists fight_timestamps_author_idx on public.fight_timestamps (author_id, created_at desc);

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
      where author_id = v_uid and created_at > now() - interval '24 hours') >= 100 then
    raise exception 'RATE_DAILY';
  end if;
  return new;
end;
$$;
revoke all on function public.limit_fight_timestamps() from public, anon, authenticated;
drop trigger if exists fight_timestamps_limit on public.fight_timestamps;
create trigger fight_timestamps_limit before insert on public.fight_timestamps
  for each row execute function public.limit_fight_timestamps();

-- 4. Captures d'écran des combats.
create table if not exists public.fight_screenshots (
  id uuid primary key default gen_random_uuid(),
  fight_id text not null references public.fights(id) on delete cascade,
  storage_path text not null check (char_length(storage_path) <= 300),
  kind text not null default 'fin_combat' check (kind in ('fin_combat', 'autre')),
  caption text not null default '' check (char_length(caption) <= 200),
  created_at timestamptz not null default now()
);
alter table public.fight_screenshots enable row level security;
revoke all on public.fight_screenshots from anon, authenticated;
grant select on public.fight_screenshots to anon, authenticated;
grant insert, delete on public.fight_screenshots to authenticated;
drop policy if exists fight_screenshots_public_read on public.fight_screenshots;
create policy fight_screenshots_public_read on public.fight_screenshots for select to anon, authenticated
  using (exists (select 1 from public.fights f where f.id = fight_id and f.published));
drop policy if exists fight_screenshots_insert_own on public.fight_screenshots;
create policy fight_screenshots_insert_own on public.fight_screenshots for insert to authenticated
  with check (exists (
    select 1 from public.fights f
    where f.id = fight_id and (f.author_id = (select auth.uid()) or public.is_admin())
  ));
drop policy if exists fight_screenshots_delete_own on public.fight_screenshots;
create policy fight_screenshots_delete_own on public.fight_screenshots for delete to authenticated
  using (exists (
    select 1 from public.fights f
    where f.id = fight_id and (f.author_id = (select auth.uid()) or public.is_admin())
  ));
create index if not exists fight_screenshots_fight_idx on public.fight_screenshots (fight_id, created_at);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fight-screenshots', 'fight-screenshots', true, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "fight_screenshots_storage_read" on storage.objects;
create policy "fight_screenshots_storage_read" on storage.objects for select to public
  using (bucket_id = 'fight-screenshots');
drop policy if exists "fight_screenshots_storage_insert" on storage.objects;
create policy "fight_screenshots_storage_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'fight-screenshots' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "fight_screenshots_storage_delete" on storage.objects;
create policy "fight_screenshots_storage_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'fight-screenshots' and ((storage.foldername(name))[1] = (select auth.uid())::text or public.is_admin()));

-- 5. Vue publique : ajoute le texte auteur normalisé pour la recherche par auteur.
drop view if exists public.fight_catalogue;
create view public.fight_catalogue with (security_invoker = true) as
select f.id, e.title, e.kind, e.level, f.turns, f.description,
  coalesce((select array_agg(c.name order by p.position) from public.fight_participants p
    join public.classes c on c.id = p.class_id where p.fight_id = f.id), '{}'::text[]) as team,
  coalesce((select array_agg(b.name order by b.name) from public.bosses b where b.encounter_id = e.id), '{}'::text[]) as bosses,
  coalesce((select array_agg(a.name order by a.name) from public.fight_achievements fa
    join public.achievements a on a.id = fa.achievement_id
    where fa.fight_id = f.id and a.encounter_id = e.id), '{}'::text[]) as achievements,
  f.created_at,
  f.duration_seconds,
  coalesce((select jsonb_agg(jsonb_build_object('class_id', c.id, 'name', c.name, 'level', p.level, 'stuff', p.stuff, 'image', c.image) order by p.position)
    from public.fight_participants p join public.classes c on c.id = p.class_id
    where p.fight_id = f.id), '[]'::jsonb) as participants,
  f.video_url,
  e.id as encounter_id,
  coalesce((select jsonb_agg(jsonb_build_object('name', b.name, 'image', b.image) order by b.name)
    from public.bosses b where b.encounter_id = e.id), '[]'::jsonb) as boss_details,
  f.author_id,
  pr.display_name as author_name,
  coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name, 'image', a.image) order by a.name)
    from public.fight_achievements fa join public.achievements a on a.id = fa.achievement_id
    where fa.fight_id = f.id and a.encounter_id = e.id), '[]'::jsonb) as achievement_details,
  public.search_norm(e.title || ' ' || coalesce((select string_agg(b.name, ' ' order by b.name)
    from public.bosses b where b.encounter_id = e.id), '')) as search_text,
  (select count(*) from public.fight_participants p where p.fight_id = f.id)::integer as group_size,
  coalesce((select min(p.level) from public.fight_participants p where p.fight_id = f.id)::integer, 0) as min_level,
  coalesce((select max(p.level) from public.fight_participants p where p.fight_id = f.id)::integer, 0) as max_level,
  public.search_norm(pr.display_name) as author_search
from public.fights f
join public.encounters e on e.id = f.encounter_id
left join public.profiles pr on pr.id = f.author_id
where f.published;
revoke all on public.fight_catalogue from anon, authenticated;
grant select on public.fight_catalogue to anon, authenticated;

commit;
