# Comment travailler sur Dofight

## Cycle de travail

1. Choisir un élément de `TODO.md` (ou une demande précise). Une branche par changement cohérent : `git switch -c feat/mon-sujet`.
2. Lire les docs concernées (`docs/SECURITE.md`, `docs/MODERATION.md`, `docs/EXPLOITATION.md`, `docs/EMAIL.md`, `docs/LEGAL.md`).
3. Modifier le code, puis lancer :

   ```bash
   npm run check
   npm run build
   ```

   `npm run check` doit finir avec 0 erreur et 0 avertissement.
4. Si la base change : ajouter un fichier `supabase/migrations/AAAAMMJJHHMMSS_description.sql` dans une transaction `begin; ... commit;`, l'appliquer sur la base de staging d'abord, puis en production avec la procédure de `docs/EXPLOITATION.md`, terminer par `notify pgrst, 'reload schema';`. Ne jamais modifier une migration déjà appliquée.
5. Vérifier le comportement concerné (au minimum la page ou l'action modifiée, et les règles RLS/RPC touchées dans une transaction annulée avec `rollback`).
6. Mettre à jour la documentation et `TODO.md` si les règles, limites, procédures ou l'état d'avancement changent.
7. Commit clair, puis push sur `main` ou pull request. Ne jamais committer `.env.local`, `.vercel/`, un jeton, un mot de passe, une clé SMTP/service_role ou un e-mail d'utilisateur.

## Règles d'architecture

- `src/lib/catalogue.ts` : schémas Zod, filtres, tri, formatage partagés (date, durée, vidéo).
- `src/lib/server/` : accès Supabase côté serveur uniquement (`catalogue.ts`, `publication.ts`, `admin.ts`).
- `src/routes/` : pages et actions SvelteKit. Les actions vérifient l'utilisateur et les droits ; les règles critiques sont aussi en base (RLS, RPC, triggers).
- Toute écriture de publication passe par les RPC `create_fight` / `update_fight` ; ne jamais rétablir d'insert/update direct sur `fights` pour les utilisateurs.
- Toute action d'administration doit être autorisée par `requireAdmin` + RLS `public.is_admin(auth.uid())`, et laisser une trace via les triggers d'audit.
- Ne pas importer `SUPABASE_SERVICE_ROLE_KEY` dans l'application déployée. Elle sert uniquement aux scripts locaux (`scripts/import-dofindex.mjs`).
- Les pages publiques n'affichent que les donjons publiés ; garder ce filtre centralisé et documenté.

## Administration et modération

Voir `docs/MODERATION.md` : onglets de `/administration`, traitement des signalements, suspension, limites anti-spam, journal.

## Base de données : vérifications utiles

- Vérifier qu'un utilisateur ne peut pas écrire directement :

  ```sql
  begin;
  set local role authenticated;
  select set_config('request.jwt.claim.sub', '<uuid>', true);
  insert into public.fights (id, encounter_id, author_id, turns, duration_seconds, video_url, description, published)
  values ('test', '<donjon>', '<uuid>', 1, 10, 'https://example.com', 'x', true);
  rollback;
  ```

  Attendu : `permission denied for table fights`.

- Vérifier les policies : `select tablename, policyname, cmd from pg_policies where schemaname = 'public' order by 1, 2;`
- Vérifier les triggers : `select tgname, tgrelid::regclass from pg_trigger where not tgisinternal;`

## Situation actuelle à connaître

- `/combats` : recherche, sélection d'un donjon par autocomplete, succès du donjon, filtre classe, tri par date, état dans l'URL (`q`, `donjon`, `achievement`, `member`, `tri`).
- `/administration` : publications, signalements, utilisateurs, catalogue, administrateurs, journal.
- `README.md` liste les fonctionnalités ; `TODO.md` liste ce qui reste (SMTP Supabase, mentions légales à compléter, staging, supervision, etc.).
