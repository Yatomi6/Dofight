# AGENTS.md — Architecture et conventions de Dofight

Ce document est la référence pour toute personne ou tout agent qui modifie Dofight. Il complète `README.md`, `TODO.md` et `docs/`.

## 1. Vue d'ensemble

- **Application** : SvelteKit 3 (Svelte 5 runes, TypeScript, Vite), déployée sur Vercel (`https://dofight.vercel.app`, projet `dofight`) ; les fonctions tournent dans la région Paris `cdg1` (`vite.config.ts`), au plus près de Supabase (`eu-west-3`).
- **Base, auth et API** : Supabase (PostgreSQL + PostgREST + Auth), projet `kxjwnauxlysevrqeozfv`.
- **Dépôt** : GitHub `Yatomi6/Dofight`, branche `main`.
- **Langue** : interface, messages et documentation en français.
- **Sans Supabase** : sans variables Supabase (`SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY`), les comptes sont désactivés et les lectures publiques renvoient des listes et statistiques vides. Aucun catalogue de démonstration n'est embarqué.

## 2. Commandes et variables

```bash
npm ci
npm run dev       # http://localhost:5173
npm run check     # svelte-check : doit afficher 0 erreur / 0 avertissement
npm run build     # build de production
npm run test:unit # Vitest : filtres, tris, schémas, repli vide, actions serveur (Supabase simulé)
npm run test:e2e  # Playwright : parcours critiques, accessibilité axe, SEO, mobile tactile
npm test          # unit puis e2e
node --check scripts/import-dofindex.mjs
```

- Variables d'application : `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (ou `SUPABASE_ANON_KEY`), lues dans `src/env.ts` et `src/hooks.server.ts`. Ne jamais exposer `SUPABASE_SERVICE_ROLE_KEY` ni `SUPABASE_JWT_SECRET` dans l'application (uniquement en local pour les scripts).
- Migrations : appliquer avec `psql "$POSTGRES_URL_NON_POOLING" -v ON_ERROR_STOP=1 -f supabase/migrations/<fichier>.sql` après avoir chargé l'environnement de production avec `vercel env pull`, puis `psql "$POSTGRES_URL_NON_POOLING" -c "notify pgrst, 'reload schema';"`. Ne jamais modifier une migration déjà appliquée. Voir `docs/EXPLOITATION.md`.
- Déploiement : `npx --no-install vercel deploy --prod --yes`, puis vérifier `https://dofight.vercel.app/api/health`.
- Tests : la CI (`ci.yml`) exécute `check`, `build`, `test:unit` puis `test:e2e`. Playwright construit l'application, lance un serveur Supabase simulé public (`tests/e2e/public-mock-server.ts`, port 54322, fixtures non-démo) et `npm run preview` sur `127.0.0.1:4173` branché sur ce mock ; `tests/e2e/authenticated-journeys.spec.ts` lance sa propre instance du mock (`tests/e2e/mock-supabase.ts`, port 54321) et une prévisualisation sur `127.0.0.1:4174`. Ne jamais faire pointer les tests vers la base de production. Détails et checklist mobile réelle : `docs/QUALITE.md`.

## 3. Structure des fichiers

```text
src/
  app.css                 imports des feuilles de style
  app.css / routes        pages, layouts, actions serveur et API
  hooks.server.ts         client Supabase par requête (locals.supabase), session, en-têtes de sécurité (CSP)
  env.ts                  variables d'environnement validées
  lib/
    catalogue.ts          schémas Zod, types, métadonnées de tri, formatage, PUBLIC_FIGHT_KINDS (client + serveur)
    community.ts          constantes/types des captures et temps forts, limites
    markdown.ts           rendu Markdown sûr (sans HTML brut) et timecodes cliquables
    reports.ts            motifs de signalement, libellés, compatibilité anciens motifs
    profile.ts            validation bio/liens du profil public (http(s), 5 liens max)
    follows.ts            libellés des changements notifiés et résumé des notifications
    explore.ts            critères des meilleurs combats, périodes du palmarès, options du graphique, schémas
    guides.ts             validation des conseils et ressources communautaires
    navigation.ts         safeNextPath (redirections internes sûres après connexion)
    support.ts            schémas, limites et helpers des contenus de la page /soutenir (liens, publicités)
    savedFilters.ts       schémas, limites et résumé lisible des filtres de bibliothèque enregistrés
    seo.ts                constantes SEO/Open Graph et troncature des descriptions
    actions.ts            actions Svelte (hideOnError)
    components/           FightRow, SearchCombobox, PublicationForm, BestFightList, GuideSection, TimelineChart, Seo.svelte, etc.
    styles/               base.css, catalogue.css, pages.css, components.css (importés dans l'ordre par app.css)
    server/
      catalogue.ts        lectures publiques : vue fight_catalogue, RPC, classes, donjons, stats, favoris
      community.ts        favoris, temps forts, captures (upload/validation/suppression storage)
      publication.ts      lecture/validation du formulaire de publication (dont captures)
      reports.ts          validation des motifs de signalement
      follows.ts          état de suivi, auteurs suivis, notifications non lues
      explore.ts          meilleurs combats, palmarès, chronologie, pages classes/succès, sitemap guides
      guides.ts           lecture, ajout et suppression des conseils et ressources communautaires
      savedFilters.ts     liste, création (query canonique + résumé) et suppression des filtres enregistrés
      support.ts          lecture publique (actifs) et admin, enregistrement/suppression des liens et publicités
      admin.ts            requireAdmin, helpers d'administration
      supabase.ts         clients serveur
  routes/
    +page.*               accueil (3 derniers combats + stats)
    +error.svelte         page 404/erreur personnalisée avec liens de retour
    sitemap.xml/          plan du site dynamique (pages publiques, donjons, classes, succès, combats, auteurs)
    combats/              bibliothèque paginée côté serveur + fiche combat
    publier/              formulaire de publication allégé
    compte/               espace utilisateur, édition de ses publications, export
    auteurs/[id]/         profil auteur
    guides/               hub des pages guides, palmarès et évolution
    donjons/              liste et page dédiée par donjon (meilleurs combats, conseils, ressources)
    classes/              liste et page dédiée par classe (meilleurs combats, conseils, ressources)
    succes/               liste recherchable et page dédiée par succès (meilleurs combats, conseils, ressources)
    palmares/             palmarès des contributeurs (semaine, mois, année, tout temps)
    statistiques/         statistiques agrégées en base et graphique d’évolution des publications
    soutenir/             page publique de soutien : liens de cagnottes et publicités (après accord du visiteur)
    administration/       espace admin (réservé, dont l’onglet « Soutenir » pour gérer /soutenir)
    api/                  API publique (voir § 5)
static/robots.txt         règles d'exploration et lien vers le sitemap
static/og-image.png       image Open Graph 1200×630
tests/unit/               tests Vitest des filtres/tris, schémas et repli vide
tests/server/             tests Vitest des actions serveur (connexion, publication, modification)
tests/e2e/                tests Playwright (parcours, Supabase simulé, accessibilité, SEO, mobile)
supabase/migrations/      schéma, vues, RPC, RLS et données versionnés
scripts/import-dofindex.mjs  import local du catalogue Dofindex
docs/                     exploitation, sécurité, modération, e-mail, légal, qualité, travailler
```

## 4. Modèle de données et sécurité

- **Tables principales** : `encounters`, `bosses`, `achievements`, `classes`, `fights`, `fight_participants`, `fight_achievements`, `profiles`, `fight_reports` (colonne `reasons text[]` multi-motifs), `fight_favorites`, `fight_timestamps`, `fight_screenshots`, `author_follows`, `user_notifications`, `guide_entries`, `saved_filters`, `support_entries`, `banned_users`, `admin_users`, `admin_audit_log`, `catalogue_imports`. `profiles` porte `bio` (≤ 1000 caractères) et `links` (jsonb, 5 liens http(s) max). Les captures sont stockées dans le bucket public Supabase Storage `fight-screenshots` (5 Mo max, PNG/JPEG/WebP vérifiés par signature) avec policies d'écriture/suppression par l'auteur et suppression admin via `public.is_admin()`. Les temps forts sont limités par le trigger `limit_fight_timestamps` (20 par utilisateur et par combat).
- **RLS** : activée partout. Les lectures publiques passent par des policies `select` (combats publiés, catalogue). Les écritures de publications passent **uniquement** par les RPC `create_fight` et `update_fight` (security definer + validations + limites anti-spam : 60 s, 5/24 h, 100 au total). Les actions de compte passent par `delete_own_account()` et les fonctions d'administration par `requireAdmin` + `public.is_admin()`. `author_follows` et `user_notifications` ont une RLS limitée à `auth.uid()` (pas d'insert direct de notifications : uniquement triggers/RPC) ; `update_fight`, le trigger `fight_notify_new` et la RPC `notify_fight_screenshots` créent les notifications des abonnés (nouveau combat publié, ou modifications hors description : donjon, tours, durée, vidéo, composition, succès, captures). `guide_entries` (conseils `tip` et ressources `resource` par donjon, classe ou succès) est lisible publiquement, insérable uniquement avec `author_id = auth.uid()` et supprimable par son auteur ou un admin ; le trigger `prepare_guide_entry` vérifie le compte non banni, l’existence de la cible, les limites (10 contributions par utilisateur et cible, 20 par 24 h) et nettoie les champs, avec contraintes de forme (titre ≤ 120, texte ≤ 2000, conseil sans URL, ressource avec URL http(s)). Les modifications/suppressions admin de `guide_entries` sont journalisées dans `admin_audit_log` par le trigger `audit_guide_entries`. `saved_filters` (filtres de bibliothèque par utilisateur) a une RLS limitée à `auth.uid()` (lecture, insertion et suppression de ses propres filtres), sans accès anonyme ni admin ; le trigger `prepare_saved_filter` nettoie les champs et impose un nom de 1 à 60 caractères, une query de 1 à 2000 caractères, un résumé ≤ 500 caractères, l’unicité du nom par utilisateur (insensible à la casse et aux espaces de bord) et un maximum de 30 filtres par compte. La suppression du compte les efface par cascade. `support_entries` (liens de soutien et publicités de `/soutenir`) est lisible publiquement uniquement pour les lignes `active = true` et modifiable uniquement par un administrateur (`public.is_admin()`), avec contraintes strictes : type `link` (URL http(s) seule) ou `ad` (iframe `embed_url` OU bannière `url` + `image_url`), titre ≤ 120, description ≤ 500, URLs http(s) sans espaces, ordre borné. Le trigger `touch_support_entry` met à jour `updated_at` et `audit_support_entries` journalise les modifications admin.
- **Administration** : les policies d'écriture admin utilisent `public.is_admin()` (sans argument, lit `auth.uid()`). Toute action admin est tracée par les triggers dans `admin_audit_log`.
- **Ne jamais** rétablir d'insert/update/delete direct sur `fights` pour les utilisateurs, ni contourner `requireAdmin`.
- **Vue publique `fight_catalogue`** (`security_invoker = true`, grant `select` à `anon`/`authenticated`) : expose les combats publiés avec `team`, `bosses`, `achievements` (noms pour filtres) ainsi que `participants` (jsonb avec `class_id`, `name`, `level`, `stuff`, `image`), `boss_details` (jsonb `name`, `image`), `achievement_details` (jsonb `id`, `name`, `image`), `search_text` (titre + boss normalisés sans accents via `public.search_norm(text)`), `author_search` (pseudo auteur normalisé sans accents), `group_size` (nombre de personnages), `min_level` et `max_level` (niveaux minimum et maximum des personnages, 0 si aucun). L'application ne fait plus de correspondance par nom pour retrouver les images/ids.
- **Fonctions SQL publiques** (grant `execute` à `anon`/`authenticated`) :
  - `search_dungeons(p_query, p_limit, p_offset)` : donjons uniquement, recherche normalisée sur titre ou boss, retourne `id, title, level, bosses(jsonb), total_count` ; limite max 50. Quand aucun ligne n'est retournée (offset hors limites ou aucun résultat), `total_count` est absent : `searchDungeons()` appelle alors `count_dungeons(p_query)` (même filtre) pour renvoyer le total exact.
  - `get_fight_favorite_count(p_fight_id)` : nombre de favoris d'un combat publié (lecture publique via RPC security definer, utilisée par le compteur de favoris).
  - `get_author_follower_count(p_author_id)` : nombre d'abonnés d'un auteur (lecture publique via RPC security definer, utilisée sur le profil auteur).
  - `notify_fight_screenshots(p_fight_id)` : réservée aux utilisateurs connectés (auteur du combat ou admin, compte non banni) ; notifie les abonnés d'une modification de captures d'écran (`changes = ['screenshots']`) après un ajout/retrait réussi.
  - `get_contributor_leaderboard(p_period)` : palmarès des contributeurs pour `week` (7 jours), `month` (30 jours), `year` (365 jours) ou `all` ; retourne rang, auteur, combats, donjons distincts, succès distincts, favoris reçus et durée totale, triés par combats puis favoris, succès et durée.
  - `get_publication_timeline(p_months)` : évolution mensuelle des combats publiés (1 à 36 mois, fuseau Europe/Paris), mois sans publication inclus à zéro.
  - `list_public_achievements(p_query, p_limit, p_offset)` et `count_public_achievements(p_query)` : index paginé et recherchable des succès des donjons publics (recherche normalisée sur le nom du succès ou du donjon).
  - `get_public_stats()` : jsonb `{ total_fights, classes: [{ name, count }] }`.
  - `get_public_statistics()` : jsonb = `get_public_stats()` + `avg_duration_seconds`, `top_dungeons` (10 donjons les plus publiés), `durations_by_dungeon` (10 durées moyennes les plus longues, avec `bosses` : `name` + `image` des boss du donjon), `durations_by_class` (toutes les classes), `durations_by_achievement` (20 succès les plus publiés, avec `image` du succès), `durations_by_group_size` et `durations_by_level` (tranches 1–50, 51–100, 101–150, 151–200). Toutes les agrégations excluent les combats non publiés ; les durées sont arrondies en secondes.
  - `find_duplicate_video(p_url, p_exclude = '')` : renvoie `{ id, title }` du combat publié (donjon) qui utilise déjà la même vidéo, hors `p_exclude` ; s'appuie sur `video_key(text)` qui canonicalise YouTube (`watch?v=`, `youtu.be`, `shorts`, `embed`, `live`, `youtube-nocookie`, paramètres supplémentaires) et Dailymotion (`dailymotion.com/video/`, `dai.ly`) en `youtube:<id>` / `dailymotion:<id>`, et garde les autres URLs en `url:<url>`.
  - `video_key(text)` : clé canonique de vidéo (fonction immutable, aussi utilisée par l'index d'expression `fights_video_key_idx`).
  - `search_norm(text)` : minuscules + suppression des accents français (miroir SQL de `normalize()` côté TypeScript).
- **Droits de colonne** : `profiles` expose `id`, `display_name`, `created_at`, `bio` et `links` en lecture à `anon` (profil public) ; les autres colonnes restent réservées. Les liens sont revalidés côté serveur/affichage et en base (`public.profile_links_valid(jsonb)` + contrainte `profiles_links_check`) : http(s) uniquement, sans identifiants ni espaces, uniques. `fights` n'autorise aucune écriture directe.
- **Index utiles** : `fights(published, created_at desc)`, `fights(author_id, created_at desc)`, `fights(encounter_id)`, `fights(video_key(video_url))`, `bosses(encounter_id)`, `bosses(lower(name))`, `achievements(encounter_id)`, `encounters(kind, title)`, index de clés primaires composites pour participants/succès.
- **Limite PostgREST** : 1000 lignes max par requête. Ne jamais réintroduire de lecture « tout le catalogue » de combats côté public ; paginer ou agréger en SQL. Seul le référentiel compact des donjons (options titre/niveau/boss, borné) est préchargé pour la recherche locale du formulaire de publication.
- **Suivi d'import** : `catalogue_imports` (RLS activée, aucun accès `anon`/`authenticated`, écrite par le script avec `service_role`) enregistre version de jeu, mode, compteurs et date.

## 5. Flux de lecture et API

### Types de combats publics (feature flag)

`PUBLIC_FIGHT_KINDS = ['Donjon']` et `isPublicFightKind()` dans `src/lib/catalogue.ts` sont la **source unique** côté application : requêtes sur `fight_catalogue`, `listEncounters`, API `/api/combats`, page compte, administration et `fightMarkImage` s'appuient dessus (aucune chaîne `'Donjon'` en dur hors de `catalogue.ts` et des filtres SQL). Les RPC `create_fight`/`update_fight`, `search_dungeons`, `count_dungeons` et `get_public_stats` n'acceptent que `Donjon` (filtre en dur en base). Pour réactiver un type, modifier la constante **et** créer une migration mettant à jour les fonctions SQL concernées.

### Bibliothèque `/combats`

- `src/routes/combats/+page.server.ts` lit l'URL (`q`, `member` répétable, `donjon`, `achievement` répétable, `auteur`, `composition` (`partielle` par défaut ou `exacte`), `tours_min`, `tours_max`, `duree_min`, `duree_max` en minutes, `niveau_min`, `niveau_max`, `tri` répétable, `page`), valide chaque paramètre avec `filterSchema`/`parseLibraryFilters` (repli `''`, `partielle` ou `recent` si invalide, bornes numériques bornées), vérifie le donjon sélectionné via `getDungeonDetails` (titre + succès du donjon), retire les succès qui ne sont pas du donjon choisi, puis appelle `listFightsPage` et `listClasses` en parallèle. `member` peut être répété (`?member=Cr%C3%A2&member=Iop`) : les valeurs sont dédupliquées, triées et limitées à 25 ; **toutes** les classes choisies doivent être présentes dans le combat (intersection), et `composition=exacte` impose `group_size` égal au nombre de classes choisies. `auteur` est une recherche partielle tolérante aux accents sur `author_search` ; `niveau_min`/`niveau_max` filtrent sur le niveau du donjon (`level`).
- `tri` accepte `recent` (défaut), `ancien`, `groupe-desc`, `groupe-asc`, `niveau-min-desc`, `niveau-min-asc`, `niveau-max-desc`, `niveau-max-asc` et peut être répété pour plusieurs critères dans l'ordre de priorité (`?tri=groupe-desc&tri=niveau-min-desc`). `fightSortOptions` dans `src/lib/catalogue.ts` est la source unique des métadonnées (valeur, libellé, champ, colonne SQL, sens). `parseFightSorts()` garde le premier critère valide par champ (date, groupe, niveau minimum, niveau maximum), dans la limite de 4, et retombe sur `['recent']`. `applyLibraryOrder()` applique chaque tri PostgREST dans l'ordre (`group_size`, `min_level`, `max_level`, `created_at`), puis `created_at desc` s'il n'y a pas de critère de date et toujours `id asc` en dernier. `addFightSort()`, `setFightSort()` et `removeFightSort()` gèrent la liste de tri côté client (ajout : si seul `recent` par défaut est actif, le nouveau critère devient principal ; un champ choisi en principal alors qu'il est déjà secondaire remonte en priorité).
- `listFightsPage(supabase, filters, page, pageSize = 20)` interroge `fight_catalogue` : `.ilike('search_text', '%...%')` pour `q` (normalisé via `normalize()`), `.ilike('author_search', '%...%')` pour `auteur`, `.contains('team', members)` (tableau des classes sélectionnées), `.eq('group_size', members.length)` si `composition=exacte`, `.contains('achievements', achievements)` (tous les succès cochés), `.eq('encounter_id', donjon)`, `.gte/.lte('turns'...)`, `.gte/.lte('duration_seconds'...)` (minutes converties en secondes), `.gte/.lte('level'...)`, `count: 'exact'`, `.range(start, start + size - 1)`. `sanitizeLibraryFilters()` centralise le retrait des succès hors donjon et de la composition exacte sans classe. « Charger plus » est cumulatif : `/combats?page=N` charge les N premières pages en une requête (`pageSize = min(N, 50) * 20`, plafond PostgREST de 1000 lignes), borne la page à `totalPages` et redirige vers l'URL canonique si `page` dépasse la dernière page ; un rechargement ou un retour arrière sur `?page=2` affiche donc bien les deux premières pages. `listFightsPage` garde la sémantique d'une page unique pour l'API et la pagination interne (`PGRST103` géré en relisant la première puis la dernière page) ; il retourne `{ fights, total, page }`. `parseLibraryFilters()` et `parsePageParam()` (dans `src/lib/server/catalogue.ts`) sont partagés entre la page, `/api/combats` et `/api/combats/search`. Le donjon sélectionné est résolu avec `getDungeonDetails()` (titre + succès du donjon ; requêtes donjon et succès lancées en parallèle). Si l'URL contient un filtre ignoré (donjon/succès inconnu), un tri par défaut, `page=1`, un paramètre inconnu ou des paramètres dans un autre ordre, le load redirige (307) vers l'URL canonique. La comparaison se fait sur `url.searchParams.toString()` (paramètres décodés) et non sur `url.search` brut : `+` et `%20` représentent tous deux un espace, sinon les titres de donjon contenant des espaces provoquaient une boucle de redirection.
- Côté client (`+page.svelte`), la recherche texte et la sélection d'un donjon passent par `GET /api/combats/search` (résultats, suggestions, donjon sélectionné et succès en une seule requête parallèle) avec un debounce de 45 ms, `AbortController` et un cache mémoire LRU avec TTL (`src/lib/searchCache.ts`, 24 entrées, 30 s, clé dont le `q` est normalisé pour réutiliser casse/accents/espaces). Quand le catalogue complet tient sur la page d'accueil de la bibliothèque (≤ 20 combats, filtres par défaut), le filtrage titre/boss est fait localement sans requête ; sinon la réponse serveur met à jour localement liste, compteur, pagination et suggestions sans navigation SSR. L'URL est synchronisée par `replaceState` dans une file ordonnée (`urlSync`) et les réponses en cache s'affichent instantanément. Une erreur réseau affiche un message avec bouton « Réessayer » et conserve l'état précédent. Un préchargement au survol et au clavier des suggestions remplit le même cache. Les filtres de classes, succès, tris, composition, fourchettes, auteur et réinitialisation utilisent `goto(url, { replace: true, reset: false, refreshAll: true })` (la pagination numérique a été remplacée par un bouton « Charger plus » qui ajoute la page suivante à la liste existante, avec cache et états chargement/erreur), et l'état local est resynchronisé depuis `data` à chaque navigation serveur. `refreshAll: true` est nécessaire car SvelteKit ne met pas à jour son URL interne après `replaceState` ; sans lui, revenir à une URL identique (réinitialisation) ne recharge pas les données. Tous les filtres et `page` sont dans l'URL. Les succès du donjon sélectionné s'affichent en cases à cocher (sélection multiple, `achievement` répétable) uniquement après le choix d'un donjon (message d'aide sinon), avec un champ `auteur`, trois paires de bornes (`tours_min`/`tours_max`, `duree_min`/`duree_max`, `niveau_min`/`niveau_max`), un choix de composition (`partielle`/`exacte`) et le paramètre `tri` répétable : le premier select « Trier par » définit le critère principal (choisir un champ déjà présent dans « Puis par » le fait remonter en priorité), les selects « Puis par » les critères suivants (un champ déjà utilisé ailleurs n'est pas proposé, chaque select secondaire est nommé avec son rang pour les lecteurs d'écran), le select « Ajouter un tri » ajoute un critère et le bouton « Retirer » l'enlève en replaçant le focus sur un select de tri voisin. La liste affichée est mise à jour immédiatement (`pendingSorts`) puis synchronisée avec l'URL/le serveur à la fin de la navigation, ce qui conserve les changements rapides. Les classes sont des boutons multi-sélection (`aria-pressed`) avec un texte « Toutes les classes choisies doivent être présentes dans le combat ».
- Les suggestions (max 20 donjons distincts, dédupliqués par `encounter_id`, `total` exact) sont renvoyées par `GET /api/combats/search` ; l'endpoint dédié `GET /api/combats/suggestions` reste disponible pour compatibilité API avec les mêmes filtres/tri dont `member` répétable (l'interface ne l'appelle plus). `SearchCombobox` est le composant partagé avec `/publier`, limite la saisie à 120 caractères (`maxlength`) et signale l'option survolée (`onoptionhover`) pour précharger les détails ou résultats. Les suggestions initiales sont dérivées des combats déjà chargés côté serveur lorsque tous les résultats tiennent dans la page ; sinon elles sont chargées à l'ouverture du champ.
- `FightRow` est l'unique ligne de combat (accueil, bibliothèque, auteur) ; elle lit les images des classes dans `fight.participants` et affiche le nombre de personnages ainsi que la plage de niveaux min–max.
- Filtres enregistrés (`src/lib/savedFilters.ts`, `src/lib/server/savedFilters.ts`, table `saved_filters`) : un utilisateur connecté enregistre les critères actifs (query canonique sans `page`, résumé lisible avec titre de donjon résolu, nom unique par compte, 30 filtres max) via l'action par défaut POST de `/combats` (`intent=save|delete`), puis les applique en un clic par un simple lien `<a href="/combats?<query>">` (SSR, sans JS). Le panneau « Mes filtres enregistrés » s'affiche avant les filtres ; un visiteur non connecté voit un lien vers `/connexion?next=/combats`. `canonicalLibraryParams()` est exporté de `src/lib/server/catalogue.ts` et partagé avec le load. Le lien de connexion du panneau transmet `next=/combats?<critères>` ; `/connexion` valide ce chemin interne via `safeNextPath()` (`src/lib/navigation.ts`, aussi utilisé par `/auth/callback`) et y revient après connexion, y compris si les critères ont été réglés avant de se connecter. Les filtres enregistrés sont inclus dans l'export JSON `/compte/export`.

### Catalogue allégé et publication

- `/publier` charge les classes (petit), le profil et le catalogue compact des donjons (`listDungeonOptions()` : id, titre, niveau, boss — environ 40 Ko bruts / 9 Ko compressés pour 207 donjons ; en cas d'échec de ce préchargement facultatif, le helper renvoie `[]` sans bloquer la page). `PublicationForm` filtre ce catalogue localement, sans délai ni requête à la frappe (saisie limitée à 120 caractères) ; si le préchargement est vide, il bascule sur `GET /api/dungeons?q=&limit=20` (debounce 40 ms, `AbortController`, cache LRU 40 entrées / 60 s, message d'erreur local si l'API échoue). Les boss + succès du donjon choisi viennent de `GET /api/dungeons/[id]`, avec cache mémoire LRU (60 entrées / 60 s), déduplication des requêtes en cours et préchargement des détails de la première suggestion puis au survol / à la navigation clavier. Le brouillon local est restauré en revalidant les identifiants via ces API.
- L'édition (`/compte/combats/[id]`) charge les classes, les participants/succès de la publication, les détails du donjon courant (`getDungeonDetails()`) et le même catalogue compact de donjons pour la recherche instantanée.
- Doublon de lien vidéo : `PublicationForm` interroge `GET /api/combats/check-video?url=...&exclude=<id>` (debounce 450 ms ; `exclude` = publication en cours d'édition) et affiche un avertissement non bloquant avec un lien vers le combat existant. La recherche passe par la RPC `find_duplicate_video` (combats publiés uniquement, identité vidéo canonique via `video_key`) ; `videoSource()`/`videoIdentity()` dans `src/lib/catalogue.ts` refait le même calcul côté client. Le bouton d'envoi reste désactivé pendant la vérification, mais un doublon détecté n'empêche pas de publier (avertissement seulement).
- `/api/catalogue` est allégé et paginé : `{ classes, dungeons, total, limit, offset }` (changement de contrat : plus de `encounters`/`bosses`/`achievements` complets ; les détails d'un donjon s'obtiennent via `/api/dungeons/[id]`). L'administration utilise encore `listReferences` (références complètes, réservée aux admins).
- Images : les URLs Dofindex externes sont utilisées directement ; l'action `use:hideOnError` masque une image cassée sans casser la mise en page (le texte reste) dans `FightRow`, la fiche combat, `/compte`, `/statistiques`, `SearchCombobox` et `PublicationForm`. Un cache/proxy local reste à prévoir (`TODO.md`).

### Autres pages

- Accueil : `listLatestFights(3)` + `getPublicStats()` (sans Supabase, `listLatestFights` renvoie `[]` et `getPublicStats` renvoie `{ total_fights: 0, classes: [] }`).
- Statistiques : `getPublicStatistics()` (agrégations sur les combats publiés, avec boss des donjons et images des succès) + images des classes depuis `listClasses()` + `getPublicationTimeline()` ; sections donjons les plus publiés (icônes des boss), durées moyennes par donjon (icônes des boss), classe (icônes de classe), niveau de donjon, succès (trophée `src/lib/assets/achievement-icon.svg` devant le titre) et taille de groupe (icône en jeu de l'onglet Amis `src/lib/assets/friends-icon.svg` devant le titre), panneau « Évolution des publications » avec graphique SVG accessible (`TimelineChart`, tableau détaillé dans `<details>`, options 6/12/24 mois via `?graphique=`).
- Pages guides : `/guides` sert de hub vers `/donjons`, `/classes`, `/succes` et `/palmares`. Chaque page détail (`/donjons/[id]`, `/classes/[id]`, `/succes/[id]`) charge l’entité, `listBestFights()` (vue `fight_catalogue`, filtres donjon / classe présente dans `team` / succès présent dans `achievements`, tri par durée, tours, niveau ou date, pagination 20), `listGuideEntries()` et les droits de l’utilisateur ; les actions `addGuide` et `removeGuide` passent par `src/lib/server/guides.ts`. `/palmares?periode=week|month|year|all` affiche `getLeaderboard()`. `/succes` pagine les succès via `list_public_achievements()` (60 par page, recherche `q`).
- Auteur : profil (`display_name`, `created_at`, `bio`, `links` via grants colonnes) + `listAuthorFights(authorId)` (requête `fight_catalogue` filtrée `author_id`, limitée à 200 ; le plafond de 100 publications par compte garantit l'exhaustivité). Les statistiques du profil (publications, donjons, classes, succès, durée moyenne, temps total, classes favorites, 6 trophées avec progression) sont calculées côté serveur à partir de ces combats. La bio est affichée avec retours à la ligne (`white-space: pre-line`), les liens validés en liste ; un visiteur connecté peut suivre/ne plus suivre l'auteur (compteur public via RPC). `/compte` renvoie `userId` pour le lien « Voir mon profil public ».
- Page `/soutenir` : liens de cagnottes/soutien et publicités gérés depuis l’onglet « Soutenir » de `/administration` (table `support_entries`). Les liens s’ouvrent dans un nouvel onglet (`rel="noopener noreferrer"`) ; les publicités (iframe ou bannière cliquable) ne sont rendues qu’après clic sur « Afficher les publicités » (choix mémorisé en `localStorage`, bouton « Masquer les publicités »). La CSP n’autorise les sources https tierces (`img-src` et `frame-src`) que sur `/soutenir` ; les autres pages conservent leur CSP stricte. Un lien « Soutenir Dofight » figure dans le pied de page et `/soutenir` est dans le sitemap.
- Compte : formulaire profil (pseudo, bio, jusqu'à 5 liens uniques), panneau « Notifications » (50 dernières par défaut puis « Afficher plus » par pages de 50, total non lues cohérent avec le badge du header calculé via `countUnreadNotifications` dans `+layout.server.ts`, marquer une/toutes comme lues), panneau « Auteurs suivis » (retrait du suivi), édition/suppression des publications et export JSON enrichi (profil, suivis, notifications).
- Fiche combat : `getFight(id)` lit directement la vue enrichie, sans enrichissement applicatif. Elle affiche la description en Markdown sûr (`src/lib/markdown.ts`, aucun HTML brut) avec timecodes `[texte](mm:ss)` et timecodes nus cliquables qui pilotent le lecteur vidéo (seek direct pour un fichier, rechargement `start`/`autoplay` pour YouTube/Dailymotion), les temps forts communautaires cliquables et leur formulaire d'ajout/suppression (l'auteur ou un admin peut supprimer, max 20 par utilisateur et combat), la galerie de captures (écran de fin identifié et autres captures), les favoris (bouton avec champ `favorite` explicite + compteur via RPC) et le signalement multi-motifs (cases à cocher `reasons`). Les lectures favoris/temps forts/captures passent par `src/lib/server/community.ts`. Les captures sont remplacées en supprimant d'abord les captures cochées puis en uploadant les nouvelles (rollback des lignes/fichiers de l'envoi en cas d'échec) ; suppression d'une publication, d'un compte ou admin : chemins collectés avant suppression en base puis fichiers retirés du bucket.

### API publiques

| Route | Paramètres | Réponse |
| --- | --- | --- |
| `GET /api/health` | — | `{ ok, database, timestamp }`, 200/503 |
| `GET /api/combats` | `q`, `member` (répétable, toutes les classes requises), `donjon`, `achievement` (répétable), `auteur`, `composition` (`partielle`/`exacte`), `tours_min`, `tours_max`, `duree_min`, `duree_max` (minutes), `niveau_min`, `niveau_max`, `tri` (répétable, `recent`, `ancien`, `groupe-desc`, `groupe-asc`, `niveau-min-desc`, `niveau-min-asc`, `niveau-max-desc`, `niveau-max-asc`), `page` (≥1, bornée à la dernière page), `limit` (1–50, défaut 20), `kind` (`Donjon`, sinon liste vide) | `{ fights, total, page, limit }` |
| `GET /api/combats/search` | mêmes paramètres de filtres/tri que `/api/combats` (sans `limit`) | `{ fights, total, page, totalPages, limit, suggestions, suggestionTotal, selectedDungeon, dungeonAchievements, filters }` ; donjon et succès résolus en parallèle des résultats et suggestions |
| `GET /api/combats/suggestions` | `q`, `member` (répétable), `donjon`, `achievement` (répétable), `auteur`, `composition`, fourchettes, `tri` (répétable) | `{ suggestions, total }` (20 donjons max) |
| `GET /api/combats/check-video` | `url` (http/https, max 500), `exclude` (id de publication à ignorer, optionnel) | `{ duplicate, fight: { id, title } \| null }` ; détecte aussi les variantes YouTube/Dailymotion d'une même vidéo, 400 si URL invalide, `Cache-Control: private, no-store` |
| `GET /api/dungeons` | `q`, `limit` (1–50, défaut 20), `offset` (même hors limites : `total` exact via `count_dungeons`) | `{ dungeons, total }` |
| `GET /api/dungeons/[id]` | — | `{ encounter, bosses, achievements }` ou 404 |
| `GET /api/catalogue` | `q`, `limit` (1–50, défaut 20), `offset` | `{ classes, dungeons, total, limit, offset }` |

Les réponses publiques de recherche (`/api/combats`, `/api/combats/search`, `/api/combats/suggestions`) déclarent `Cache-Control: public, max-age=10, s-maxage=30, stale-while-revalidate=120` ; `/api/dungeons`, `/api/dungeons/[id]` et `/api/catalogue` déclarent `public, max-age=60, s-maxage=300, stale-while-revalidate=600`. En production, Vercel normalise actuellement l'en-tête servi en `public, max-age=10` (recherche) et `public, max-age=60` (donjons/catalogue) et gère le cache edge (`x-vercel-cache: HIT` observé, avec `age`). `check-video` reste `private, no-store`. Les erreurs de lecture Supabase renvoient 503 avec un message français générique (sauf préchargement facultatif des options de donjons qui retombe sur une liste vide).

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
- Tests : toute règle de filtre/tri ou action serveur modifiée doit être couverte par Vitest (par exemple `tests/unit/profile.test.ts` pour la bio, les liens et les notifications) ; tout parcours critique (connexion, publication, modification, filtres, liens auteur/boss/succès, pages donjon/classe/succès, palmarès, graphique d’évolution, conseils communautaires) doit rester couvert par Playwright. Ne jamais utiliser la base de production dans les tests ; utiliser le mock Supabase local (`tests/e2e/mock-supabase.ts`) ou les tests mockés.
- Ne jamais committer `.env.local`, `.vercel/`, des jetons, clés SMTP/`service_role` ou des e-mails d'utilisateurs ; ne jamais exposer l'e-mail d'un compte de test dans les réponses ou la documentation.
- Après une modification : `npm run check` doit rester à 0 erreur / 0 avertissement, puis `npm test` et `npm run build`. Vérifier la page/API touchée et les règles SQL dans une transaction `begin; ... rollback;`.
- Mettre à jour `AGENTS.md`, `README.md`, `docs/` et `TODO.md` quand l'architecture, les règles, les limites ou les procédures changent.

## 8. Limites et travaux connus

Voir `TODO.md` pour la liste à jour : SMTP Supabase, mentions légales à compléter, staging/sauvegardes/supervision, planification et purge de l'import Dofindex, cache/proxy d'images, tests sur de vrais téléphones et test manuel avec lecteur d'écran (checklist dans `docs/QUALITE.md`), pagination éventuelle de l'administration, CSP par nonces.
