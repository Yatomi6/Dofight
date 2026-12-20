begin;

-- Restreint les droits d'écriture de authenticated aux seules colonnes éditables du profil.
-- L'avatar (et les autres colonnes système) restent pilotés par les triggers security definer.
revoke insert, update on public.profiles from authenticated;
grant insert (id, display_name, bio, links) on public.profiles to authenticated;
grant update (display_name, bio, links) on public.profiles to authenticated;

commit;
