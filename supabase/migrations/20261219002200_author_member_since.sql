begin;

-- Permet aux visiteurs anonymes d'afficher la date d'inscription publique du profil auteur.
grant select (created_at) on public.profiles to anon;

commit;
