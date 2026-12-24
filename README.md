# Dofight

Bibliothèque communautaire de combats DOFUS. Dofight permet d’explorer des combats, de comparer les compositions et de consulter des stratégies adaptées à ses personnages.

**Site** — [dofight.vercel.app](https://dofight.vercel.app)

## Fonctionnalités

- Catalogue de donjons paginé côté serveur (20 combats par page, bouton « Charger plus »), recherche instantanée par nom ou boss (résultats et suggestions combinés, cache mémoire et CDN, rendu local sans rechargement de page), sélection d’un donjon avec succès multiples à cocher, filtre par plusieurs classes (composition partielle ou exacte), recherche par auteur tolérante aux accents, fourchettes de tours, durée et niveau, tris multiples cumulables par date, nombre de personnages, niveau minimum ou niveau maximum des personnages, filtres et page conservés dans l’URL, filtres personnels enregistrés (30 max par compte, nom unique, critères complets résumés) à appliquer en un clic depuis `/combats`.
- Pages dédiées par donjon, classe et succès : meilleurs combats publiés classés par durée, tours, niveau ou date (pagination), badges de donjon (records généraux de vitesse, de vitesse solo, de niveau le plus bas en solo et de moins de tours en solo ou en groupe, plus trois records par classe en solo : combat le plus rapide, niveau le plus bas et moins de tours), conseils des joueurs et liens vers des ressources externes ajoutés ou supprimés par leur auteur (ou un admin), limites anti-spam de 10 contributions par élément et 20 par 24 h, hub `/guides` (donjons, classes, succès), listes `/donjons`, `/classes`, `/succes` (recherche paginée) et pages détail indexées dans le sitemap.
- Palmarès des contributeurs (semaine, mois, année, tout temps) trié par combats publiés, favoris reçus, succès partagés et durée totale, et graphique compact en courbe continue de l’activité des publications (24 heures, 30 jours ou 365 jours) sur `/statistiques`.
- Fiches de combat avec participants (niveau, stuff, icônes de classe), niveau du donjon, tours, durée, date de publication, façade vidéo locale chargée après clic (YouTube, Dailymotion, fichiers directs ; aucune requête au service vidéo avant le choix, vérification de disponibilité oEmbed via `/api/combats/video-status`), boss et succès cliquables, page auteur, description en Markdown complet et sûr (markdown-it : titres hiérarchisés, tableaux, listes, cases à cocher, code, citations, liens et images) avec timecodes cliquables, timecodes structurés par titre (ex. : Tours de jeu, Phase du boss) avec propositions de la communauté validées ou refusées par l’auteur du combat avant publication (nom du contributeur discret, sans date), captures d’écran (écran de fin de combat très recommandé, ordre personnalisable, compression automatique en WebP avant envoi) et favoris avec compteur.
- Profil auteur enrichi : avatar Discord synchronisé automatiquement (repli sur les initiales si l’image échoue) affiché à côté du nom de l’auteur partout où il apparaît (fiche combat, timecodes, page auteur, palmarès, badges, conseils et ressources, notifications, auteurs suivis, administration), date d’inscription, bio et liens personnalisables (http/https, 5 max), statistiques (publications, donjons, classes, succès, temps partagé) et classes favorites. Suivi d’auteurs avec notifications des nouveaux combats et des modifications cruciales (tout sauf la description, captures d’écran comprises), compteur d’abonnés et badge de notifications non lues dans le header.
- Publication d’un combat (brouillon local, recherche de donjon instantanée avec filtrage local et détails préchargés, avertissement en cas de lien vidéo déjà utilisé, description Markdown, captures d’écran optionnelles dans un seul champ (écran de fin très recommandé), compression WebP automatique avec aperçu du gain, ordre des captures personnalisable, validation serveur et en base), modification et suppression de ses publications, favoris retrouvables dans le compte, notifications des auteurs suivis et gestion des suivis.
- [À propos de Dofight](https://dofight.vercel.app/a-propos) présente le projet, les sources et les contributions. Le [guide d’analyse d’un combat](https://dofight.vercel.app/guides/analyser-un-combat) explique comment comparer deux tentatives.
- Page « Soutenir Dofight » (`/soutenir`, accessible par l’onglet direct « Soutenir » de la barre du haut et le lien du pied de page) : liens de cagnottes et de soutien (dont un lien Ko-fi par défaut) et emplacements publicitaires (iframe, bannière cliquable ou Google AdSense) gérés depuis l’onglet « Soutenir » de `/administration` ; un emplacement Google AdSense par défaut peut aussi être activé avec les variables d’environnement `ADSENSE_CLIENT` et `ADSENSE_SLOT`. La diffusion Google exige aussi `ADSENSE_CMP_CERTIFIED=true` après validation de la CMP certifiée. La page présente aussi les contributions gratuites et une FAQ. Voir [la procédure AdSense](docs/EXPLOITATION.md#publicités-consentement-et-adstxt). Toutes les URL sont en https, 100 entrées maximum. Les publicités ne se chargent que sur cette page et uniquement après accord explicite du visiteur ; les autres pages restent sans publicité.
- Statistiques agrégées en base : donjons les plus publiés et durées moyennes par donjon (avec les icônes des boss), classe, succès (trophée devant le titre), taille de groupe (icône Amis du jeu devant le titre), niveau de donjon et évolution des publications dans le temps.
- Comptes : création et connexion avec Discord ou Google (OAuth via Supabase Auth), avatar du compte synchronisé automatiquement, pseudo unique obligatoire pour publier (prérempli avec le nom Discord, un pseudo déjà pris est refusé avec un message explicite), profil, bio et liens, suppression définitive du compte avec confirmation `SUPPRIMER`. Les visiteurs consultent tout le catalogue et les fiches publiques sans compte, mais ne peuvent rien créer, modifier, signaler, favoriser, suivre ni enregistrer sans être connectés.
- Modération : signalements multi-cibles par les comptes connectés (combat, record, capture, timecode, profil, contribution de guide) avec 13 motifs et un signalement unique par contenu et par compte ; rôle de modérateur restreint aux publications, signalements, utilisateurs et demandes de retrait ; avertissements, suspensions temporaires de 1 à 365 jours, bannissement définitif réservé aux administrateurs et levée ; historique des sanctions et recours dans « Mon compte » ; demande de retrait sans compte `/retrait-contenu` (5 demandes par e-mail et 24 h) ; page `/regles-records` ; vidéos et liens externes contrôlés ; journal d’audit étendu. Voir [la procédure de modération](docs/MODERATION.md).
- Limites anti-spam : 60 s entre deux publications, 5 publications par 24 h, 100 par compte, 1 signalement par contenu et par utilisateur (20 par 24 h), 5 demandes de retrait par e-mail et 24 h, 20 timecodes par combat et 100 par 24 h, 10 contributions de guide par cible et 20 par 24 h.
- Partage et référencement : balises Open Graph et Twitter avec image de partage 1200×630, `robots.txt`, `sitemap.xml` dynamique (pages publiques, donjons, classes, succès, combats et auteurs) et page 404 personnalisée avec liens de retour.
- Mode sombre complet accessible depuis le bouton du header : thème clair ou sombre enregistré dans le navigateur, reprise du thème système au premier passage et application avant l’affichage pour éviter tout flash.
- Qualité : tests Vitest des filtres/tris et actions serveur, tests Playwright des parcours critiques (dont connexion, publication et modification avec Supabase simulé, liens auteur/boss/succès, pages guides, palmarès, graphique d’évolution et conseils communautaires), audit d'accessibilité axe WCAG A/AA en clair et en sombre et vérifications tactiles en émulation mobile.

La base Supabase contient le catalogue, les classes (avec leur icône), boss et succès, les profils, les publications, les signalements multi-cibles, les rôles de modération, les sanctions et leur historique, les demandes de retrait, les acceptations des CGU versionnées et le journal d’audit. Les références des donjons, des combats de quête, des succès et des images proviennent de l’API publique [Dofindex](https://api.dofindex.com/), en lecture seule. Seuls les donjons sont proposés sur le site ; les combats de quête restent en base mais masqués côté site.

## Développement

Prérequis — Node.js 24 et npm.

```bash
npm ci
npm run dev
```

Le serveur de développement est disponible sur http://localhost:5173.

```bash
npm run check
npm run lint
npm run format:check
npm run build
npm run test:unit
npm run test:coverage
npm run test:db    # contrat PostgreSQL réel (PostgreSQL requis, base jetable)
npm run test:e2e   # installer les navigateurs une fois : npx playwright install chromium firefox webkit
npm run audit:deps
npm test           # unit puis e2e
```

`check` vérifie les types et les composants Svelte, `lint` lance ESLint et `format:check` vérifie le formatage Prettier, `build` génère l’application de production pour Vercel, `test:unit` et `test:coverage` lancent Vitest (avec couverture V8 et seuils bloquants), `test:db` applique les migrations et vérifie RLS, triggers et RPC sur PostgreSQL réel, `test:e2e` lance Playwright sous Chromium et mobile tactile, avec des parcours dédiés sous Firefox et WebKit (compatibilité, accessibilité, clavier) (parcours critiques, accessibilité axe, SEO, mobile tactile, tests visuels, performance/CLS) sans jamais toucher la base de production et `audit:deps` contrôle toutes les dépendances (production et développement). Détails et checklist des tests sur de vrais téléphones : [`docs/QUALITE.md`](docs/QUALITE.md).

## Supabase et sécurité

Les migrations versionnées se trouvent dans `supabase/migrations/` et s’appliquent dans l’ordre (la plus récente inclut l’administration, les RPC de publication sécurisées, les signalements multi-motifs, les bannissements, le journal d’audit, l’index unique de pseudo, la vue `fight_catalogue` enrichie avec recherche auteur, les RPC de lecture `search_dungeons`/`get_public_stats`, les favoris, timecodes et captures d’écran avec leur bucket Storage, le suivi d’auteurs avec notifications (captures incluses) et le profil public personnalisable (bio/liens validés en application et en base), les pages guides avec conseils/ressources communautaires, le palmarès des contributeurs et l’évolution des publications (migration `20261219003400_guides_leaderboards_timeline.sql`), les filtres de bibliothèque enregistrés (migration `20261219003500_saved_filters.sql`), et les contenus de la page de soutien (migrations `20261219003600_support_page.sql` et `20261219003700_support_adsense.sql`), les badges de donjon (migrations `20261219003800_dungeon_badges.sql`, `20261219004000_badge_leaderboards.sql`, `20261219004100_badge_rules_turns.sql` et `20261220000400_class_fewest_turns_badges.sql`, RPC `get_dungeon_badges`, `get_all_dungeon_badges`, records par classe en solo uniquement dont moins de tours, badges de moins de tours solo/groupe et tri par badges dans la bibliothèque) et l’administration sans e-mail (migration `20261219003900_admin_users_without_email.sql`, RPC `admin_list_users()` sans colonne e-mail), et les timecodes structurés par titre avec validation par l’auteur (migrations `20261220000000_timestamp_titles_validation.sql` et `20261220000100_timestamp_rls_split.sql`) l’ordre des captures d’écran (migration `20261220000200_screenshot_positions.sql`), ainsi que l’activité des publications par heure ou par jour (migration `20261220000300_publication_activity.sql`), et le retrait des expéditions du site, conservées en stock avec le type `Expédition` comme les quêtes (migration `20261220000500_hide_expeditions.sql`)). Configurer `SUPABASE_URL` et `SUPABASE_PUBLISHABLE_KEY` dans `.env.local` et dans les variables du projet Vercel. L’application n’utilise que ces clés publiques.

Les avatars des profils (`profiles.avatar_url`) sont synchronisés automatiquement depuis les métadonnées du compte Discord par des triggers SQL (migration `20261220000600_discord_avatar.sql`) et exposés dans `fight_catalogue`, les badges, le palmarès et l’administration. Les droits d’écriture de `authenticated` sur `profiles` sont restreints aux seules colonnes éditables (`display_name`, `bio`, `links`, et `id` en insertion) par la migration `20261220000700_profile_column_grants.sql`.

Les comptes sont gérés par Supabase Auth avec les providers Discord et Google (OAuth 2.0, PKCE). Les administrateurs sont listés dans `public.admin_users` ; les onglets « Administrateurs » et « Soutenir » de `/administration` permettent de gérer les administrateurs et les liens/publicités de `/soutenir`. Les écritures de publications passent par des fonctions serveur validées (`create_fight`, `update_fight`), et les actions d’administration sont inscrites dans `admin_audit_log`.

En l’absence de configuration Supabase, les listes et statistiques publiques sont vides et les comptes sont désactivés.

## Authentification Discord

La création de compte et la connexion passent uniquement par Discord ou Google OAuth (Supabase Auth). Aucun SMTP ni mot de passe Dofight n’est nécessaire. La configuration des providers Discord et Google et des URL de redirection est décrite dans [`docs/AUTHENTIFICATION.md`](docs/AUTHENTIFICATION.md).

## Documentation

- [Visuels de DOFUS](docs/VISUELS.md) — sources et utilisation des illustrations de l’interface.
- [`AGENTS.md`](AGENTS.md) — consignes pour les agents et développeurs.
- [Architecture](docs/ARCHITECTURE.md), [base de données](docs/DATABASE.md), [fonctionnalités](docs/FONCTIONNALITES.md) et [API](docs/API.md) — références techniques.
- [`docs/EXPLOITATION.md`](docs/EXPLOITATION.md) — déploiement, migrations, sauvegardes, supervision, incidents.
- [`docs/SECURITE.md`](docs/SECURITE.md) — modèle de sécurité, RLS, RPC, en-têtes, points de vigilance.
- [`docs/MODERATION.md`](docs/MODERATION.md) — guide administrateur, signalements, sanctions, limites.
- [`docs/AUTHENTIFICATION.md`](docs/AUTHENTIFICATION.md) — configuration Discord OAuth + Supabase Auth, parcours de connexion et suppression de compte.
- [`docs/LEGAL.md`](docs/LEGAL.md) — pages légales et données personnelles.
- [`docs/DROITS.md`](docs/DROITS.md) — registre des contenus, sources, droits et confirmations humaines en attente.
- [`docs/QUALITE.md`](docs/QUALITE.md) — tests automatisés, audit d'accessibilité, SEO/partage et checklist des tests sur de vrais téléphones.
- [`docs/BETA.md`](docs/BETA.md) — préparation de la bêta accompagnée : missions, scénarios, checklist appareils, protocole Discord réel et décision GO / NO GO.
- [`docs/TRAVAILLER.md`](docs/TRAVAILLER.md) — comment travailler : cycle, migrations, règles d'architecture, vérifications.
- [`TODO.md`](TODO.md) — liste des travaux restants.

## Structure

```text
src/
  lib/              Données, composants, actions et styles partagés
  lib/styles/       Feuilles de style (base, catalogue, pages, composants) importées par app.css
  lib/server/       Accès serveur (catalogue, publication, admin)
  routes/           Pages SvelteKit, actions serveur et API
  app.css           Point d’entrée des styles
  hooks.server.ts   Session Supabase et en-têtes de sécurité
tests/            Tests Vitest (unitaires/serveur) et Playwright (E2E)
static/           image Open Graph og-image.png, ressources publiques (robots.txt est une route dynamique)
supabase/migrations/  Schéma, sécurité, vues/RPC et données versionnés
docs/             Guides d’exploitation, sécurité, modération, authentification, légal, qualité
AGENTS.md         Consignes de travail et index des références
```

La stack est composée de SvelteKit, TypeScript et Vite, avec l’adaptateur Vercel officiel.

## Déploiement

Le projet Vercel s’appelle `dofight` et est relié au dépôt GitHub `Yatomi6/Dofight` : chaque push sur `main` déploie automatiquement en production, et chaque pull request crée une préversion. Un déploiement manuel reste possible depuis le répertoire du projet, après avoir ouvert une session Vercel :

```bash
npx vercel deploy --prod
```

La CI GitHub Actions (`.github/workflows/ci.yml`) vérifie `lint`, `format:check`, `check`, `build`, `test:coverage`, `audit:deps` et `test:e2e` ainsi que `test:db` sur PostgreSQL 17, sur chaque pull request et sur `main` ; Dependabot suit npm et GitHub Actions. Les fichiers d’environnement locaux et le dossier `.vercel/` sont exclus de Git.

Données du catalogue issues de Dofindex. Les données du jeu et les graphismes appartiennent à Ankama.

## Mentions

Dofight est un projet communautaire indépendant et non affilié à Ankama. DOFUS et les éléments de son univers restent la propriété de leurs ayants droit. Voir [`/mentions-legales`](https://dofight.vercel.app/mentions-legales), [`/confidentialite`](https://dofight.vercel.app/confidentialite) et [`/cgu`](https://dofight.vercel.app/cgu).
