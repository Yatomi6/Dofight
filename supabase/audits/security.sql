-- Audit sécurité Supabase (lecture seule)
-- Usage : psql "$POSTGRES_URL_NON_POOLING" -v ON_ERROR_STOP=1 -f supabase/audits/security.sql
\pset pager off
\echo '=== Tables publiques sans Row Level Security ==='
select n.nspname as schema, c.relname as table
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind in ('r', 'p')
  and not c.relrowsecurity
order by c.relname;

\echo '=== Vues publiques sans security_invoker ==='
select n.nspname as schema, c.relname as view
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'v'
  and not exists (
    select 1
    from unnest(coalesce(c.reloptions, '{}'::text[])) as option
    where option ilike 'security_invoker=%'
  )
order by c.relname;

\echo '=== Fonctions security definer sans search_path ==='
select n.nspname as schema, p.proname as function
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.prosecdef
  and not exists (
    select 1
    from unnest(coalesce(p.proconfig, '{}'::text[])) as setting
    where setting ilike 'search_path=%'
  )
order by p.proname;

\echo '=== Fonctions security definer exécutables par anon ==='
select p.oid::regprocedure as function,
       has_function_privilege('anon', p.oid, 'execute') as anon_execute,
       has_function_privilege('authenticated', p.oid, 'execute') as authenticated_execute
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.prosecdef
order by p.proname;

\echo '=== Policies RLS par table publique ==='
select tablename, count(*) as policies
from pg_policies
where schemaname = 'public'
group by tablename
order by tablename;

\echo '=== Grants d’écriture directs à anon (doit être vide) ==='
select table_name, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and grantee = 'anon'
  and privilege_type in ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE')
order by table_name, privilege_type;
