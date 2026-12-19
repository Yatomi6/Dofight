begin;

-- Filtres de la bibliothèque enregistrés par utilisateur.
create table if not exists public.saved_filters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  query text not null,
  summary text not null default '',
  created_at timestamptz not null default now(),
  constraint saved_filters_name_check check (char_length(btrim(name)) between 1 and 60),
  constraint saved_filters_query_check check (char_length(query) between 1 and 2000),
  constraint saved_filters_summary_check check (char_length(summary) <= 500)
);
create index if not exists saved_filters_user_created_idx on public.saved_filters (user_id, created_at desc);
create unique index if not exists saved_filters_user_name_unique on public.saved_filters (user_id, lower(btrim(name)));

alter table public.saved_filters enable row level security;
revoke all on public.saved_filters from anon, authenticated;
grant select, insert, delete on public.saved_filters to authenticated;

drop policy if exists saved_filters_read_own on public.saved_filters;
create policy saved_filters_read_own on public.saved_filters for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists saved_filters_insert_own on public.saved_filters;
create policy saved_filters_insert_own on public.saved_filters for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists saved_filters_delete_own on public.saved_filters;
create policy saved_filters_delete_own on public.saved_filters for delete to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.prepare_saved_filter()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or new.user_id is distinct from v_uid then raise exception 'AUTH_REQUIRED'; end if;
  new.name := btrim(coalesce(new.name, ''));
  new.query := btrim(coalesce(new.query, ''));
  new.summary := btrim(coalesce(new.summary, ''));
  if char_length(new.name) not between 1 and 60 then raise exception 'INVALID_NAME'; end if;
  if char_length(new.query) not between 1 and 2000 then raise exception 'EMPTY_FILTER'; end if;
  if char_length(new.summary) > 500 then raise exception 'INVALID_FILTER'; end if;
  if (select count(*) from public.saved_filters sf where sf.user_id = new.user_id) >= 30 then
    raise exception 'LIMIT_REACHED';
  end if;
  return new;
end;
$$;
revoke all on function public.prepare_saved_filter() from public, anon, authenticated;
drop trigger if exists prepare_saved_filter on public.saved_filters;
create trigger prepare_saved_filter before insert on public.saved_filters
  for each row execute function public.prepare_saved_filter();

commit;
