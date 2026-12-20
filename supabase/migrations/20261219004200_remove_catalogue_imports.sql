begin;

-- Supprimer le journal des anciens imports du catalogue, devenu inutile.
drop table if exists public.catalogue_imports;

commit;
