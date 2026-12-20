-- Schéma minimal qui imite Supabase Auth, Storage et pg_cron sur un PostgreSQL nu.
-- Utilisé uniquement par les tests de contrat (tests/db) sur une base jetable.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin bypassrls;
  end if;
end
$$;

grant usage on schema public to anon, authenticated, service_role;

-- Supabase Auth : seule la table users et auth.uid() sont utilisées par les migrations.
create schema if not exists auth;
create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  raw_user_meta_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
grant select on auth.users to service_role;

-- Supabase Storage : tables buckets/objects, RLS activée et helper foldername().
create schema if not exists storage;
create table if not exists storage.buckets (
  id text primary key,
  name text not null,
  public boolean not null default false,
  file_size_limit bigint,
  allowed_mime_types text[]
);
create table if not exists storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text not null references storage.buckets(id) on delete cascade,
  name text not null,
  owner uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table storage.objects enable row level security;
create or replace function storage.foldername(p_name text)
returns text[]
language sql
immutable
as $$
  select (string_to_array(p_name, '/'))[1:greatest(array_length(string_to_array(p_name, '/'), 1) - 1, 0)];
$$;
grant usage on schema storage to anon, authenticated, service_role;
grant execute on function storage.foldername(text) to anon, authenticated, service_role;
grant select on storage.buckets to anon, authenticated, service_role;
grant select, insert, update, delete on storage.objects to anon, authenticated, service_role;

-- pg_cron n'est pas installé sur le PostgreSQL de test : petit substitut pour
-- appliquer la migration de purge sans perdre le reste de son SQL.
create schema if not exists cron;
create table if not exists cron.job (
  jobid bigserial primary key,
  jobname text not null,
  schedule text not null,
  command text not null
);
create or replace function cron.schedule(p_jobname text, p_schedule text, p_command text)
returns bigint
language sql
as $$
  insert into cron.job (jobname, schedule, command)
  values (p_jobname, p_schedule, p_command)
  returning jobid;
$$;
create or replace function cron.unschedule(p_jobid bigint)
returns boolean
language sql
as $$
  delete from cron.job where jobid = p_jobid
  returning true;
$$;
