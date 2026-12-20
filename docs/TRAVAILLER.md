# Comment travailler sur Dofight

## Cycle de travail

1. Choisir un élément de `TODO.md` (ou une demande précise). Une branche par changement cohérent : `git switch -c feat/mon-sujet`.
2. Lire les docs concernées (`docs/SECURITE.md`, `docs/MODERATION.md`, `docs/EXPLOITATION.md`, `docs/AUTHENTIFICATION.md`, `docs/LEGAL.md`, `docs/QUALITE.md`).
3. Modifier le code, puis lancer :

   ```bash
   npm run check
   npm test
   npm run build
   ```

   `npm run check` doit finir avec 0 erreur et 0 avertissement, ainsi que `npm run lint` et `npm run format:check`. `npm test` lance Vitest puis Playwright (sans toucher la production), `npm run test:coverage` mesure la couverture V8 avec seuils bloquants, `npm run test:db` exécute les tests de contrat PostgreSQL réel et `npm run audit:deps` audite toutes les dépendances (production et développement) ; voir `docs/QUALITE.md` pour l'accessibilité, le SEO, les tests visuels/performance et la checklist mobile réelle.

4. Si la base change : ajouter un fichier `supabase/migrations/AAAAMMJJHHMMSS_description.sql` dans une transaction `begin; ... commit;`, l'appliquer sur la base de staging d'abord, puis en production avec la procédure de `docs/EXPLOITATION.md`, terminer par `notify pgrst, 'reload schema';`. Ne jamais modifier une migration déjà appliquée. Ajouter les assertions correspondantes dans `tests/db/contracts.test.ts` et lancer `npm run test:db`.
5. Vérifier le comportement concerné (au minimum la page ou l'action modifiée, et les règles RLS/RPC touchées dans une transaction annulée avec `rollback`). Mettre à jour ou ajouter les tests Vitest/Playwright et l'audit axe si une page, un filtre, une action ou un parcours change. Après un changement visuel voulu, mettre à jour les captures de `tests/e2e/visual.spec.ts-snapshots/` et les relire.
6. Mettre à jour la documentation et `TODO.md` si les règles, limites, procédures ou l'état d'avancement changent.
7. Commit clair, puis push sur `main` ou pull request. Ne jamais committer `.env.local`, `.vercel/`, un jeton, un secret Discord/OAuth, une clé service_role ou une donnée personnelle (adresse e-mail d'utilisateur).

## Règles d'architecture

Voir [les consignes](../AGENTS.md), [la structure](ARCHITECTURE.md), [les vues et RPC](DATABASE.md), [les parcours](FONCTIONNALITES.md) et [les API](API.md). En résumé :

- `src/lib/catalogue.ts` : schémas Zod, types, filtres/tri de secours, formatage partagés, et `PUBLIC_FIGHT_KINDS` (source unique du filtre « donjons uniquement »).
- `src/lib/server/` : accès Supabase côté serveur uniquement (`catalogue.ts`, `publication.ts`, `community.ts`, `admin.ts`, `adminData.ts`, `follows.ts`, `explore.ts`, `guides.ts`, `savedFilters.ts`, `support.ts`, `badges.ts`, `monitoring.ts`, `site.ts`, `rateLimit.ts`). Les pages publiques passent par ces helpers, jamais par une lecture brute de `fights`. `src/lib/markdown.ts` rend le Markdown complet et sûr avec `markdown-it` et `markdown-it-task-lists` (HTML brut désactivé, titres hiérarchisés, tableaux, listes, code, citations, images, timecodes cliquables) et `src/lib/reports.ts` centralise les motifs de signalement.
- `src/routes/` : pages et actions SvelteKit. Les actions vérifient l'utilisateur et les droits ; les règles critiques sont aussi en base (RLS, RPC, triggers).
- Styles : les couleurs passent par les variables CSS de `src/lib/styles/base.css` (`:root` pour le clair, `:root[data-theme='dark']` pour le sombre). Ne pas ajouter de couleur claire codée en dur dans un composant ou un autre fichier CSS.
- Toute écriture de publication passe par les RPC `create_fight` / `update_fight` ; ne jamais rétablir d'insert/update direct sur `fights` pour les utilisateurs.
- Toute action d'administration doit être autorisée par `requireAdmin` + RLS `public.is_admin()`, et laisser une trace via les triggers d'audit.
- Ne jamais exposer de clé `service_role` dans l'application déployée : elle n'est pas nécessaire au fonctionnement du site.
- Pagination obligatoire pour toute liste publique (PostgREST coupe à 1000 lignes) : `listFightsPage` (20 par page, filtres SQL sur `fight_catalogue`), `search_dungeons` (max 50), `get_public_stats` (agrégat SQL). Ne jamais charger tout le catalogue dans une page ou l'envoyer au client.
- Les pages publiques n'affichent que les donjons publiés via `PUBLIC_FIGHT_KINDS` ; les quêtes et les expéditions restent en stock en base (types `Quête` et `Expédition`) mais masquées du public. Garder ce filtre centralisé et documenté.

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

- `/combats` : recherche instantanée (endpoint combiné `/api/combats/search`, cache mémoire LRU avec TTL et clé normalisée, annulation des requêtes, filtrage local exact quand tout le catalogue tient sur la page, mise à jour locale de la liste et de l'URL sans navigation SSR, message d'erreur avec reprise), sélection d'un donjon par autocomplete, succès multiples à cocher, filtre par plusieurs classes (toutes requises) avec composition partielle ou exacte, recherche auteur tolérante aux accents, fourchettes de tours, durée (minutes) et niveau du donjon, tris multiples cumulables par date, nombre de personnages et niveau minimum/maximum des personnages (priorité dans l'ordre choisi), bouton « Charger plus » (20 par page, ajout à la liste ; `?page=N` est cumulatif et conserve les N premières pages au rechargement), état complet dans l'URL (`q`, `donjon`, `achievement` répétable, `member` répétable, `auteur`, `composition`, `tours_min`/`tours_max`, `duree_min`/`duree_max`, `niveau_min`/`niveau_max`, `tri` répétable, `page`). Les navigations serveur utilisent `goto(..., { refreshAll: true })` pour recharger les données même après un `replaceState`. Barre de filtres compacte où les 20 classes passent sur plusieurs lignes sans défilement horizontal, et panneau latéral « Mes filtres enregistrés » (compte connecté) : enregistrement des critères actifs sous un nom (query canonique sans pagination, résumé lisible, 30 max, nom unique), sélection dans une liste déroulante qui applique immédiatement le filtre, suppression du filtre affiché ; un visiteur non connecté voit un lien vers `/connexion?next=...` qui le ramène sur `/combats` avec ses critères après connexion.
- `/publier` et l'édition préchargent le catalogue compact des donjons (options titre/niveau/boss) pour un filtrage local instantané ; les détails (`/api/dungeons/[id]`) sont mis en cache LRU avec TTL et préchargés, avec repli API (`/api/dungeons`, cache LRU et message d'erreur local) si le préchargement est vide ou échoue.
- Profils auteurs et compte : bio et liens http(s) (5 max) sur le profil public, suivre/ne plus suivre un auteur avec compteur d'abonnés, notifications des nouveaux combats et modifications cruciales hors description (badge non lues), panneaux « Notifications » et « Auteurs suivis » dans « Mon compte ».
- Pages guides et communauté : `/guides` (hub), `/donjons`, `/classes`, `/succes` et leurs pages détail (meilleurs combats publiés triés par durée, tours, niveau ou date, badges de donjon — records généraux de vitesse (toutes compositions et solo), de niveau le plus bas en solo et de moins de tours (solo et groupe), plus trois records par classe en solo uniquement (vitesse, niveau le plus bas et moins de tours) —, conseils et ressources externes des joueurs), `/palmares` (semaine, mois, année, tout temps) avec palmarès des badges de donjon, et graphique compact en courbe continue de l’activité des publications (24 heures, 30 jours ou 365 jours, sans tableau de données) sur `/statistiques`. Les badges de donjon s’affichent sur chaque combat concerné (bibliothèque avec tri par nombre de badges, fiche combat, page auteur, compte, meilleurs combats) et sur la page auteur.
- Fiches combat : favoris (compte + compteur via RPC `get_fight_favorite_count`), timecodes structurés par titre avec validation des propositions par l’auteur du combat (nom du contributeur discret, sans date), captures d'écran (bucket `fight-screenshots`, champ unique, ordre personnalisable, compression WebP automatique dans le navigateur), description en Markdown complet et sûr (`markdown-it`, titres hiérarchisés, tableaux, listes, code, citations, timecodes cliquables), signalement multi-motifs. La suppression d'une publication ou d'un compte nettoie les fichiers du bucket.
- `/soutenir` : page publique de soutien (liens de cagnottes/soutien et publicités iframe, bannière ou Google AdSense gérées dans l’onglet « Soutenir » de `/administration`, table `support_entries`, 100 entrées maximum, URL https uniquement). Les publicités ne se chargent qu’après accord explicite du visiteur et la CSP n’autorise les sources https tierces et AdSense que sur cette page.
- `/administration` : publications, signalements (motifs multiples), utilisateurs, catalogue, soutien (liens et publicités de `/soutenir`), administrateurs, journal (chargement complet des références, réservé aux admins).
- Qualité et partage : `docs/QUALITE.md` détaille les tests Vitest/Playwright (dont Supabase simulé pour le parcours connecté), l'audit axe WCAG A/AA, le SEO (`Seo.svelte`, `og-image.png`, `robots.txt`, `sitemap.xml`, page 404) et la checklist des tests sur de vrais téléphones (non réalisés sans appareil physique).
- `README.md` liste les fonctionnalités, `AGENTS.md` centralise les consignes, `TODO.md` liste ce qui reste (configuration Discord OAuth, activation AdSense, staging, supervision, tests réels sur téléphone, etc.).
