begin;

-- Journal des imports du catalogue (écrit uniquement par le script local avec service_role).
create table if not exists public.catalogue_imports (
  id bigint generated always as identity primary key,
  source text not null default 'dofindex',
  game_version text not null,
  mode text not null check (mode in ('dungeons-only', 'full')),
  dungeons integer not null default 0,
  bosses integer not null default 0,
  achievements integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.catalogue_imports enable row level security;
revoke all on table public.catalogue_imports from anon, authenticated;
revoke all on sequence public.catalogue_imports_id_seq from anon, authenticated;
create index if not exists catalogue_imports_created_idx on public.catalogue_imports (created_at desc);

commit;
