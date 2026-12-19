# AGENTS.md — Architecture et conventions de Dofight

Ce document est la référence pour toute personne ou tout agent qui modifie Dofight. Il complète `README.md`, `TODO.md` et `docs/`.

## 1. Vue d'ensemble

- **Application** : SvelteKit 3 (Svelte 5 runes, TypeScript, Vite), déployée sur Vercel (`https://dofight.vercel.app`, projet `dofight`).
- **Base, auth et API** : Supabase (PostgreSQL + PostgREST + Auth), projet `kxjwnauxlysevrqeozfv`.
- **Dépôt** : GitHub `Yatomi6/Dofight`, branche `main`.
- **Langue** : interface, messages et documentation en français.
- **Fallback local** : sans variables Supabase (`SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY`), l'application sert le catalogue de démonstration `src/lib/fights.ts` et désactive les comptes. Toutes les fonctions de lecture ont ce chemin de repli.

## 2. Commandes et variables

```bash
npm ci
npm run dev       # http://localhost:5173
npm run check     # svelte-check : doit afficher 0 erreur / 0 avertissement
npm run build     # build de production
npm run test:unit # Vitest : filtres, tris, sitemap, actions serveur (Supabase simulé)
npm run test:e2e  # Playwright : parcours critiques, accessibilité axe, SEO, mobile tactile
npm test          # unit puis e2e
node --check scripts/import-dofindex.mjs
```

- Variables d'application : `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (ou `SUPABASE_ANON_KEY`), lues dans `src/env.ts` et `src/hooks.server.ts`. Ne jamais exposer `SUPABASE_SERVICE_ROLE_KEY` ni `SUPABASE_JWT_SECRET` dans l'application (uniquement en local pour les scripts).
- Migrations : appliquer avec `psql "$POSTGRES_URL_NON_POOLING" -v ON_ERROR_STOP=1 -f supabase/migrations/<fichier>.sql` après avoir chargé l'environnement de production avec `vercel env pull`, puis `psql "$POSTGRES_URL_NON_POOLING" -c "notify pgrst, 'reload schema';"`. Ne jamais modifier une migration déjà appliquée. Voir `docs/EXPLOITATION.md`.
- Déploiement : `npx --no-install vercel deploy --prod --yes`, puis vérifier `https://dofight.vercel.app/api/health`.
- Tests : la CI (`ci.yml`) exécute `check`, `build`, `test:unit` puis `test:e2e`. Playwright construit l'application et lance `npm run preview` sur `127.0.0.1:4173` avec les variables Supabase forcées à vide ; `tests/e2e/authenticated-journeys.spec.ts` lance en plus un serveur Supabase simulé local (`tests/e2e/mock-supabase.ts`) et une prévisualisation sur `127.0.0.1:4174`. Ne jamais faire pointer les tests vers la base de production. Détails et checklist mobile réelle : `docs/QUALITE.md`.

## 3. Structure des fichiers

```text
src/
  app.css                 imports des feuilles de style
  app.css / routes        pages, layouts, actions serveur et API
  hooks.server.ts         client Supabase par requête (locals.supabase), session, en-têtes de sécurité (CSP)
  env.ts                  variables d'environnement validées
  lib/
    catalogue.ts          schémas Zod, types, filtres/tri de secours, formatage, PUBLIC_FIGHT_KINDS (client + serveur)
    fights.ts             combats de démonstration (fallback sans Supabase)
    seo.ts                constantes SEO/Open Graph et troncature des descriptions
    actions.ts            actions Svelte (hideOnError)
    components/           FightRow, SearchCombobox, PublicationForm, Seo.svelte, etc.
    styles/               base.css, catalogue.css, pages.css, components.css (importés dans l'ordre par app.css)
    server/
      catalogue.ts        lectures publiques : vue fight_catalogue, RPC, classes, donjons, stats
      publication.ts      lecture/validation du formulaire de publication
      admin.ts            requireAdmin, helpers d'administration
      supabase.ts         clients serveur
  routes/
    +page.*               accueil (3 derniers combats + stats)
    +error.svelte         page 404/erreur personnalisée avec liens de retour
    sitemap.xml/          plan du site dynamique (pages publiques, combats, auteurs)
    combats/              bibliothèque paginée côté serveur + fiche combat
    publier/              formulaire de publication allégé
    compte/               espace utilisateur, édition de ses publications, export
    auteurs/[id]/         profil auteur
    statistiques/         statistiques agrégées en base
    administration/       espace admin (réservé)
    api/                  API publique (voir § 5)
static/robots.txt         règles d'exploration et lien vers le sitemap
static/og-image.png       image Open Graph 1200×630
tests/unit/               tests Vitest des filtres/tris (repli local)
tests/server/             tests Vitest des actions serveur (connexion, publication, modification)
tests/e2e/                tests Playwright (parcours, Supabase simulé, accessibilité, SEO, mobile)
supabase/migrations/      schéma, vues, RPC, RLS et données versionnés
scripts/import-dofindex.mjs  import local du catalogue Dofindex
docs/                     exploitation, sécurité, modération, e-mail, légal, qualité, travailler
```

## 4. Modèle de données et sécurité

- **Tables principales** : `encounters`, `bosses`, `achievements`, `classes`, `fights`, `fight_participants`, `fight_achievements`, `profiles`, `fight_reports`, `banned_users`, `admin_users`, `admin_audit_log`, `catalogue_imports`.
- **RLS** : activée partout. Les lectures publiques passent par des policies `select` (combats publiés, catalogue). Les écritures de publications passent **uniquement** par les RPC `create_fight` et `update_fight` (security definer + validations + limites anti-spam : 60 s, 5/24 h, 100 au total). Les actions de compte passent par `delete_own_account()` et les fonctions d'administration par `requireAdmin` + `public.is_admin()`.
- **Administration** : les policies d'écriture admin utilisent `public.is_admin()` (sans argument, lit `auth.uid()`). Toute action admin est tracée par les triggers dans `admin_audit_log`.
- **Ne jamais** rétablir d'insert/update/delete direct sur `fights` pour les utilisateurs, ni contourner `requireAdmin`.
- **Vue publique `fight_catalogue`** (`security_invoker = true`, grant `select` à `anon`/`authenticated`) : expose les combats publiés avec `team`, `bosses`, `achievements` (noms pour filtres) ainsi que `participants` (jsonb avec `class_id`, `name`, `level`, `stuff`, `image`), `boss_details` (jsonb `name`, `image`), `achievement_details` (jsonb `id`, `name`, `image`), `search_text` (titre + boss normalisés sans accents via `public.search_norm(text)`), `group_size` (nombre de personnages), `min_level` et `max_level` (niveaux minimum et maximum des personnages, 0 si aucun). L'application ne fait plus de correspondance par nom pour retrouver les images/ids.
- **Fonctions SQL publiques** (grant `execute` à `anon`/`authenticated`) :
  - `search_dungeons(p_query, p_limit, p_offset)` : donjons non-démo uniquement, recherche normalisée sur titre ou boss, retourne `id, title, level, is_demo, bosses(jsonb), total_count` ; limite max 50. Quand aucun ligne n'est retournée (offset hors limites ou aucun résultat), `total_count` est absent : `searchDungeons()` appelle alors `count_dungeons(p_query)` (même filtre) pour renvoyer le total exact.
  - `get_public_stats()` : jsonb `{ total_fights, demo_fights, real_fights, classes: [{ name, count }] }`. `total_fights` inclut les démos, `demo_fights` et `real_fights` les séparent, et `classes` **exclut les démos**.
  - `get_public_statistics()` : jsonb = `get_public_stats()` + `avg_duration_seconds`, `top_dungeons` (10 donjons les plus publiés), `durations_by_dungeon` (10 durées moyennes les plus longues, avec `bosses` : `name` + `image` des boss du donjon), `durations_by_class` (toutes les classes), `durations_by_achievement` (20 succès les plus publiés, avec `image` du succès), `durations_by_group_size` et `durations_by_level` (tranches 1–50, 51–100, 101–150, 151–200). Toutes les agrégations excluent les combats non publiés et les démos ; les durées sont arrondies en secondes.
  - `find_duplicate_video(p_url, p_exclude = '')` : renvoie `{ id, title }` du combat publié (donjon) qui utilise déjà la même vidéo, hors `p_exclude` ; s'appuie sur `video_key(text)` qui canonicalise YouTube (`watch?v=`, `youtu.be`, `shorts`, `embed`, `live`, `youtube-nocookie`, paramètres supplémentaires) et Dailymotion (`dailymotion.com/video/`, `dai.ly`) en `youtube:<id>` / `dailymotion:<id>`, et garde les autres URLs en `url:<url>`.
  - `video_key(text)` : clé canonique de vidéo (fonction immutable, aussi utilisée par l'index d'expression `fights_video_key_idx`).
  - `search_norm(text)` : minuscules + suppression des accents français (miroir SQL de `normalize()` côté TypeScript).
- **Droits de colonne** : `profiles` expose `id`, `display_name` et `created_at` en lecture à `anon` (date « Membre depuis » du profil public) ; les autres colonnes restent réservées. `fights` n'autorise aucune écriture directe.
- **Index utiles** : `fights(published, created_at desc)`, `fights(author_id, created_at desc)`, `fights(encounter_id)`, `fights(video_key(video_url))`, `bosses(encounter_id)`, `bosses(lower(name))`, `achievements(encounter_id)`, `encounters(kind, title)`, index de clés primaires composites pour participants/succès.
- **Limite PostgREST** : 1000 lignes max par requête. Ne jamais réintroduire de lecture « tout le catalogue » côté public ; paginer ou agréger en SQL.
- **Suivi d'import** : `catalogue_imports` (RLS activée, aucun accès `anon`/`authenticated`, écrite par le script avec `service_role`) enregistre version de jeu, mode, compteurs et date.

## 5. Flux de lecture et API

### Types de combats publics (feature flag)

`PUBLIC_FIGHT_KINDS = ['Donjon']` et `isPublicFightKind()` dans `src/lib/catalogue.ts` sont la **source unique** côté application : requêtes sur `fight_catalogue`, `listEncounters`, API `/api/combats`, page compte, administration et `fightMarkImage` s'appuient dessus (aucune chaîne `'Donjon'` en dur hors de `catalogue.ts`, des données de démo et des filtres SQL). Les RPC `create_fight`/`update_fight`, `search_dungeons`, `count_dungeons` et `get_public_stats` n'acceptent que `Donjon` (filtre en dur en base). Pour réactiver un type, modifier la constante **et** créer une migration mettant à jour les fonctions SQL concernées.

### Bibliothèque `/combats`

- `src/routes/combats/+page.server.ts` lit l'URL (`q`, `member` répétable, `donjon`, `achievement`, `tri` répétable, `page`), valide chaque paramètre avec `filterSchema`/`parseLibraryFilters` (repli `''` ou `recent` si invalide), vérifie le donjon sélectionné via `getDungeonDetails` (titre + succès du donjon), puis appelle `listFightsPage` et `listClasses` en parallèle. `member` peut être répété (`?member=Cr%C3%A2&member=Iop`) : les valeurs sont dédupliquées, triées et limitées à 25 ; **toutes** les classes choisies doivent être présentes dans le combat (intersection).
- `tri` accepte `recent` (défaut), `ancien`, `groupe-desc`, `groupe-asc`, `niveau-min-desc`, `niveau-min-asc`, `niveau-max-desc`, `niveau-max-asc` et peut être répété pour plusieurs critères dans l'ordre de priorité (`?tri=groupe-desc&tri=niveau-min-desc`). `fightSortOptions` dans `src/lib/catalogue.ts` est la source unique des métadonnées (valeur, libellé, champ, colonne SQL, sens). `parseFightSorts()` garde le premier critère valide par champ (date, groupe, niveau minimum, niveau maximum), dans la limite de 4, et retombe sur `['recent']`. `applyLibraryOrder()` applique chaque tri PostgREST dans l'ordre (`group_size`, `min_level`, `max_level`, `created_at`), puis `created_at desc` s'il n'y a pas de critère de date et toujours `id asc` en dernier ; `sortFights()` reproduit exactement le même ordre pour le fallback sans Supabase à partir des mêmes métadonnées. `addFightSort()`, `setFightSort()` et `removeFightSort()` gèrent la liste de tri côté client (ajout : si seul `recent` par défaut est actif, le nouveau critère devient principal ; un champ choisi en principal alors qu'il est déjà secondaire remonte en priorité).
- `listFightsPage(supabase, filters, page, pageSize = 20)` interroge `fight_catalogue` : `.ilike('search_text', '%...%')` pour `q` (normalisé via `normalize()`), `.contains('team', members)` (tableau des classes sélectionnées), `.contains('achievements', [achievement])`, `.eq('encounter_id', donjon)`, `count: 'exact'`, `.range(start, start + size - 1)`. La page demandée est bornée à `totalPages` (si PostgREST renvoie `PGRST103` pour un décalage hors limites, le helper relit la première page pour obtenir le total puis la dernière page) ; `listFightsPage` retourne `{ fights, total, page }`. `parseLibraryFilters()` et `parsePageParam()` (dans `src/lib/server/catalogue.ts`) sont partagés entre la page et `/api/combats`. Le donjon sélectionné est résolu avec `getDungeonDetails(..., true)` pour accepter aussi les démos visibles dans la bibliothèque. Si l'URL contient un filtre ignoré (donjon/succès inconnu), un tri par défaut, `page=1`, un paramètre inconnu ou des paramètres dans un autre ordre, le load redirige (307) vers l'URL canonique. La comparaison se fait sur `url.searchParams.toString()` (paramètres décodés) et non sur `url.search` brut : `+` et `%20` représentent tous deux un espace, sinon les titres de donjon contenant des espaces provoquaient une boucle de redirection.
- Côté client (`+page.svelte`), les changements de filtres utilisent `goto(url, { replace: true, reset: false })` (recherche texte debouncée à 300 ms, suggestions à 180 ms) ; la pagination utilise des liens `<a href>` + `goto(..., { replace: false })`. Tous les filtres et `page` sont dans l'URL. Le select « Succès » n'est actif qu'après le choix d'un donjon (désactivé avec un texte d'aide sinon) et affiche les succès de ce donjon ; ce texte d'aide est hors de la ligne des champs pour que les selects restent alignés, et le paramètre `tri` est répétable : le premier select « Trier par » définit le critère principal (choisir un champ déjà présent dans « Puis par » le fait remonter en priorité), les selects « Puis par » les critères suivants (un champ déjà utilisé ailleurs n'est pas proposé, chaque select secondaire est nommé avec son rang pour les lecteurs d'écran), le select « Ajouter un tri » ajoute un critère et le bouton « Retirer » l'enlève en replaçant le focus sur un select de tri voisin. La liste affichée est mise à jour immédiatement (`pendingSorts`) puis synchronisée avec l'URL/le serveur à la fin de la navigation, ce qui conserve les changements rapides. Les classes sont des boutons multi-sélection (`aria-pressed`) avec un texte « Toutes les classes choisies doivent être présentes dans le combat ».
- Les suggestions viennent de `GET /api/combats/suggestions` (max 20 donjons distincts, dédupliqués par `encounter_id`, `total` exact), avec les mêmes filtres/tri dont `member` répétable. `SearchCombobox` est le composant partagé avec `/publier`.
- `FightRow` est l'unique ligne de combat (accueil, bibliothèque, auteur) ; elle lit les images des classes dans `fight.participants` et affiche le nombre de personnages ainsi que la plage de niveaux min–max.

### Catalogue allégé et publication

- `/publier` ne charge que `classes` (petit) et le profil ; `PublicationForm` cherche les donjons via `GET /api/dungeons?q=&limit=20&offset=0` et charge boss + succès du donjon choisi via `GET /api/dungeons/[id]`. Le brouillon local est restauré en revalidant les identifiants via ces API.
- L'édition (`/compte/combats/[id]`) ne charge que les classes, les participants/succès de la publication et les détails du donjon courant (`getDungeonDetails(..., true)` pour tolérer une démo existante).
- Doublon de lien vidéo : `PublicationForm` interroge `GET /api/combats/check-video?url=...&exclude=<id>` (debounce 450 ms ; `exclude` = publication en cours d'édition) et affiche un avertissement non bloquant avec un lien vers le combat existant. La recherche passe par la RPC `find_duplicate_video` (combats publiés uniquement, identité vidéo canonique via `video_key`) ; `videoSource()`/`videoIdentity()` dans `src/lib/catalogue.ts` refait le même calcul côté client/fallback sans Supabase. Le bouton d'envoi reste désactivé pendant la vérification, mais un doublon détecté n'empêche pas de publier (avertissement seulement).
- `/api/catalogue` est allégé et paginé : `{ classes, dungeons, total, limit, offset }` (changement de contrat : plus de `encounters`/`bosses`/`achievements` complets ; les détails d'un donjon s'obtiennent via `/api/dungeons/[id]`). L'administration utilise encore `listReferences` (références complètes, réservée aux admins).
- Images : les URLs Dofindex externes sont utilisées directement ; l'action `use:hideOnError` masque une image cassée sans casser la mise en page (le texte reste) dans `FightRow`, la fiche combat, `/compte`, `/statistiques`, `SearchCombobox` et `PublicationForm`. Un cache/proxy local reste à prévoir (`TODO.md`).

### Autres pages

- Accueil : `listLatestFights(3)` + `getPublicStats()` (le fallback sans Supabase renvoie `classes: []` et `real_fights: 0`, comme la RPC SQL qui exclut les démos).
- Statistiques : `getPublicStatistics()` (toutes les agrégations hors démos, avec boss des donjons et images des succès) + images des classes depuis `listClasses()` ; sections donjons les plus publiés (icônes des boss), durées moyennes par donjon (icônes des boss), classe (icônes de classe), niveau de donjon, succès (trophée `src/lib/assets/achievement-icon.svg` devant le titre) et taille de groupe (icône en jeu de l'onglet Amis `src/lib/assets/friends-icon.svg` devant le titre).
- Auteur : profil (`display_name`, `created_at` via grant colonne) + `listAuthorFights(authorId)` (requête `fight_catalogue` filtrée `author_id`, limitée à 200 ; le plafond de 100 publications par compte garantit l'exhaustivité). Les statistiques du profil (publications, donjons, classes, succès, durée moyenne, temps total, classes favorites, 6 trophées avec progression) sont calculées côté serveur à partir de ces combats ; `/compte` renvoie `userId` pour le lien « Voir mon profil public ».
- Fiche combat : `getFight(id)` lit directement la vue enrichie, sans enrichissement applicatif.

### API publiques

| Route | Paramètres | Réponse |
| --- | --- | --- |
| `GET /api/health` | — | `{ ok, database, timestamp }`, 200/503 |
| `GET /api/combats` | `q`, `member` (répétable, toutes les classes requises), `donjon`, `achievement`, `tri` (répétable, `recent`, `ancien`, `groupe-desc`, `groupe-asc`, `niveau-min-desc`, `niveau-min-asc`, `niveau-max-desc`, `niveau-max-asc`), `page` (≥1, bornée à la dernière page), `limit` (1–50, défaut 20), `kind` (`Donjon`, sinon liste vide) | `{ fights, total, page, limit }` |
| `GET /api/combats/suggestions` | `q`, `member` (répétable), `donjon`, `achievement`, `tri` (répétable) | `{ suggestions, total }` (20 donjons max) |
| `GET /api/combats/check-video` | `url` (http/https, max 500), `exclude` (id de publication à ignorer, optionnel) | `{ duplicate, fight: { id, title } \| null }` ; détecte aussi les variantes YouTube/Dailymotion d'une même vidéo, 400 si URL invalide, `Cache-Control: private, no-store` |
| `GET /api/dungeons` | `q`, `limit` (1–50, défaut 20), `offset` (même hors limites : `total` exact via `count_dungeons`) | `{ dungeons, total }` |
| `GET /api/dungeons/[id]` | — | `{ encounter, bosses, achievements }` ou 404 (démos exclues) |
| `GET /api/catalogue` | `q`, `limit` (1–50, défaut 20), `offset` | `{ classes, dungeons, total, limit, offset }` |

Les réponses publiques de catalogue/donjons portent `Cache-Control: public, max-age=60` (Vercel peut normaliser l'en-tête) ; `check-video` et les suggestions sont privées. Les erreurs de lecture Supabase renvoient 503 avec un message français générique.

## 6. Import Dofindex

`scripts/import-dofindex.mjs` (local uniquement, `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`) :

- throttle 250 ms/requête (5 req/s), cache `.cache/dofindex/<version>`, upserts par lots de 100 ;
- options : `--dungeons-only` (donjons, boss, succès de donjons, images de classes) et `--dry-run` (aucune écriture, aucune clé requise) ;
- enregistre chaque import réussi dans `catalogue_imports` (version de jeu, mode, compteurs) ; `--dry-run` n'écrit rien ;
- ne supprime pas les entrées obsolètes et n'est pas planifié (voir `TODO.md`).

## 7. Conventions de développement

- Valider les entrées serveur avec Zod ; ne jamais faire confiance aux paramètres d'URL ou de formulaire.
- Les écritures critiques et règles métier (limites, rôles, appartenance) sont en base (RLS/RPC/triggers), pas seulement dans les actions SvelteKit.
- Les actions d'administration appellent `requireAdmin` et vérifient l'utilisateur ; l'UI admin est un confort, pas la sécurité.
- Utiliser les helpers de `src/lib/server/catalogue.ts` plutôt que d'interroger `fights` directement dans les pages publiques.
- Garder les types partagés dans `src/lib/catalogue.ts` ; les imports serveur utilisent `#lib/server/...`.
- Styles : les règles communes sont dans `src/lib/styles/` ; ne pas recréer un monolithe `app.css`.
- Accessibilité : labels associés, `aria-expanded`/`aria-activedescendant` pour les combobox, `aria-busy` pendant les navigations, `aria-current` pour la pagination, lien d'évitement vers `main#contenu`, un seul `h1` par page (`class="sr-only"` quand aucun titre visible n'est souhaité, notamment sur les onglets principaux), `alt` sur les images porteuses de sens (`alt=""` pour les décoratives), contrastes WCAG AA. `tests/e2e/accessibility.spec.ts` (et le test authentifié pour `/compte`, `/publier`, édition) vérifie axe WCAG A/AA : toute nouvelle page doit y être ajoutée si elle est publique.
- SEO : chaque page utilise `<Seo>` (titre, description, canonical, Open Graph/Twitter ; `noindex` pour les pages privées). Une nouvelle page publique doit être ajoutée au `sitemap.xml` (`src/routes/sitemap.xml/+server.ts`) et ne pas être bloquée par `static/robots.txt`.
- Tests : toute règle de filtre/tri ou action serveur modifiée doit être couverte par Vitest ; tout parcours critique (connexion, publication, modification, filtres, liens auteur/boss/succès) doit rester couvert par Playwright. Ne jamais utiliser la base de production dans les tests ; utiliser le repli local ou `tests/e2e/mock-supabase.ts`.
- Ne jamais committer `.env.local`, `.vercel/`, des jetons, clés SMTP/`service_role` ou des e-mails d'utilisateurs ; ne jamais exposer l'e-mail d'un compte de test dans les réponses ou la documentation.
- Après une modification : `npm run check` doit rester à 0 erreur / 0 avertissement, puis `npm test` et `npm run build`. Vérifier la page/API touchée et les règles SQL dans une transaction `begin; ... rollback;`.
- Mettre à jour `AGENTS.md`, `README.md`, `docs/` et `TODO.md` quand l'architecture, les règles, les limites ou les procédures changent.

## 8. Limites et travaux connus

Voir `TODO.md` pour la liste à jour : SMTP Supabase, mentions légales à compléter, staging/sauvegardes/supervision, planification et purge de l'import Dofindex, cache/proxy d'images, tests sur de vrais téléphones et test manuel avec lecteur d'écran (checklist dans `docs/QUALITE.md`), pagination éventuelle de l'administration, CSP par nonces.
