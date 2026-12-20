# Qualité, accessibilité, SEO et tests mobiles

Ce document décrit les contrôles automatiques de Dofight, ce qu'ils couvrent, leurs limites et la checklist des tests à faire sur de vrais téléphones.

## Commandes

```bash
npm run check      # svelte-check : 0 erreur / 0 avertissement attendu
npm run build      # build de production
npm run test:unit  # Vitest : filtres, tris, sitemap et actions serveur
npm run test:e2e   # Playwright : parcours navigateur, accessibilité, SEO, mobile tactile
npm test           # test:unit puis test:e2e
```

La première fois, installer Chromium pour Playwright : `npx playwright install chromium` (la CI installe aussi les dépendances système avec `--with-deps`).

La CI GitHub Actions (`.github/workflows/ci.yml`) exécute `check`, `build`, `test:unit`, installe Chromium puis lance `test:e2e`. Playwright construit l'application, lance un serveur Supabase simulé public sur `127.0.0.1:54322` (`tests/e2e/public-mock-server.ts`, fixtures non-démo) et `npm run preview` sur `127.0.0.1:4173` branché sur ce mock : les tests publics ne touchent jamais la base de production.

## Tests automatisés des parcours critiques

### Vitest (`tests/unit`, `tests/server`)

| Fichier | Ce qui est vérifié |
| --- | --- |
| `tests/unit/catalogue.test.ts` | Déduplication/tri des classes, borne de page, un seul tri par champ, nouveau schéma de filtres (auteur, composition, fourchettes, succès multiples), timecodes vidéo, listes et statistiques vides sans Supabase, acceptation du type en stock `Expédition` masqué du public comme `Quête`, formatage des durées et dates, borne et normalisation du niveau d’un personnage entre 1 et 200. |
| `tests/unit/markdown.test.ts` | Rendu Markdown complet et sûr avec `markdown-it` : échappement du HTML brut, six niveaux de titres avec classes distinctes et sans `h1`, listes imbriquées, cases à cocher, citations, tableaux, code clôturé, liens http(s) et autoliens, images en lazy loading pour les hôtes autorisés et liens pour les images externes bloquées par la CSP, refus des liens `javascript:`/`data:`, timecodes cliquables `[texte](mm:ss)` avec libellé Markdown/échappé, dans les tableaux et listes de tâches, timecodes nus hors code. |
| `tests/unit/community.test.ts` | Motifs de signalement (validation, libellés, compatibilité anciens motifs), limites et helpers communautaires (formulaire de captures unique/ordonné avec manifeste et index de fichiers, groupement des timecodes validés par titre). |
| `tests/unit/searchCache.test.ts` | Cache LRU des recherches : réaffichage d'une entrée, ordre d'éviction, remplacement d'une clé, vidage et expiration TTL. |
| `tests/unit/profile.test.ts` | Profil public : bio bornée (1000 caractères), liens http(s) sans identifiants ni espaces (5 max, uniques), rejet des URL dangereuses, des liens incomplets et des doublons, filtrage/déduplication des liens stockés invalides, résumé des notifications (nouveau combat, données modifiées triées/dédupliquées, captures incluses). |
| `tests/unit/explore.test.ts` | Critères des meilleurs combats et périodes du palmarès (repli sûr), options et formatage du graphique d’activité (24 heures, 30 jours, 365 jours), schémas des lignes de palmarès et de points d’activité, validation des conseils et ressources (longueurs, URL http(s) sans identifiants ni espaces). |
| `tests/unit/savedFilters.test.ts` | Filtres enregistrés : validation/nettoyage du nom, schéma, résumé lisible de tous les critères (borné à 500 caractères), query canonique sans pagination ni tri par défaut. |
| `tests/unit/badges.test.ts` | Badges de donjon : validation des schémas de réponse (`get_dungeon_badges` et records globaux), structure vide neuve, détection de présence, libellé de taille de groupe, libellés lisibles des badges généraux (dont moins de tours solo et groupe) et par classe (vitesse, niveau le plus bas et moins de tours annoncés en solo), distinction général/classe, index par combat avec tri des généraux avant les classes, groupement par donjon et classement des détenteurs. |
| `tests/server/badges.test.ts` | Badges côté serveur avec Supabase simulé : appels de `get_dungeon_badges` et `get_all_dungeon_badges`, lecture des records généraux, par classe et globaux, rattachement aux combats avec tri des généraux avant les classes, repli vide sans Supabase, en erreur ou avec une réponse invalide. |
| `tests/unit/support.test.ts` | Page Soutenir : validation des liens et publicités strictement en https (iframe, bannière ou Google AdSense, sans mélange des formats), refus des URL dangereuses et longueurs excessives, conversion des lignes et extraction du domaine affiché. |
| `tests/server/support.test.ts` | Soutien côté serveur avec Supabase simulé : lecture publique des entrées actives et repli indisponible, lecture admin et erreur 503, enregistrement nettoyé (lien, iframe, bannière), mise à jour, erreurs, suppression par identifiant. |
| `tests/server/monitoring.test.ts` | Supervision des erreurs serveur : classement des erreurs (validation, framework < 500 ignorées, application 5xx et inconnue 500), journalisation JSON sans query string, troncature du message, envoi de l'alerte webhook Discord en https avec mentions désactivées, refus des URL absentes ou non https, échec réseau ou réponse non 2xx signalé sans lever, étranglement à une alerte par minute. |
| `tests/server/savedFilters.test.ts` | Filtres enregistrés avec Supabase simulé : refus d'un visiteur sans Supabase, nom vide et filtre vide, enregistrement canonique avec résumé, mapping des doublons/limite/erreurs, suppression limitée à son propre filtre, lecture et repli indisponible ; connexion avec retour `next` interne et refus des redirections externes. |
| `tests/server/guides.test.ts` | Contributions guides avec Supabase simulé : visiteur refusé, ajout de conseil et de ressource avec auteur connecté, mapping des limites anti-spam, suppression d’une contribution, lecture avec pseudo auteur. |
| `tests/server/actions.test.ts` | Connexion Discord (CGU obligatoires, comptes indisponibles sans Supabase, appel `signInWithOAuth` avec `provider: 'discord'` et `redirectTo` exact `/auth/callback`, cookie court `dofight_oauth_next` limité à un `next` interne (repli `/compte`), redirection externe maîtrisée, erreur Supabase et effacement du cookie), retour OAuth (lecture et suppression du cookie `next`, échange du code via `exchangeCodeForSession`, redirection sûre, refus des redirections externes, refus des anciens OTP e-mail, renvoi vers `/connexion?erreur=discord`), session Discord uniquement (`tests/unit/auth.test.ts` : comptes Discord acceptés, comptes e-mail et fournisseurs mélangés refusés), pseudo suggéré depuis Discord (`tests/unit/profile.test.ts` : nom complet, discriminant retiré, repli sur le nom d’utilisateur, borne à 40 caractères), suppression du compte (visiteur refusé, confirmation `SUPPRIMER` seule sans mot de passe, appel `delete_own_account` et déconnexion), publication (visiteur refusé, formulaire invalide, niveaux de personnage hors 1–200 refusés avec message dédié, bornes 1 et 200 acceptées, appel `create_fight` avec les bons paramètres et redirection, erreurs métier), modification (redirection connexion, auteur différent refusé, validation, appel `update_fight`, redirection admin, erreur `FORBIDDEN`). |

Les actions serveur sont testées avec un client Supabase simulé (fonctions `vi.fn()`) : aucune requête réelle n'est envoyée.

### Vérification SQL des badges de donjon

La RPC `public.get_dungeon_badges` a été vérifiée sur PostgreSQL réel dans une transaction annulée (`begin` … `rollback`, aucune donnée conservée), avec huit combats publiés et non publiés sur un donjon sans combat : vitesse solo devant un groupe, égalités de durée départagées par les tours puis par l'ancienneté, niveau le plus bas en solo avec égalité départagée par l'ancienneté, classe en double dans une composition dédupliquée, et combat non publié ignoré. Les onze contrôles sont passés. La fonction renvoie aussi la structure vide attendue pour un donjon inconnu et reste exécutable par le rôle `anon`. La migration `20261220000400_class_fewest_turns_badges.sql` a ensuite été testée de la même façon dans une transaction annulée : `get_dungeon_badges` renvoie `fewest_turns` pour chaque classe en solo des donjons testés et `get_all_dungeon_badges` expose les records `class_fewest_turns` correspondants.

### Playwright (`tests/e2e`)

| Fichier | Ce qui est vérifié |
| --- | --- |
| `critical-journeys.spec.ts` | Filtrer par classes (intersection), rechercher un donjon au clavier (combobox, flèches, Entrée), filtrer par succès multiples à cocher, fourchettes tours/durée/niveau, auteur tolérant aux accents, composition exacte, réinitialiser, trier, cliquer sur les liens boss, succès et auteur depuis une fiche combat (page auteur comprise), vérifier sur une fiche le Markdown complet (hiérarchie visible des titres `#` et `##`), les timecodes regroupés par titre et la galerie de captures, voir la barre de filtres compacte avec les 20 classes affichées sur plusieurs lignes sans défilement horizontal (fourchettes min–max, colonne latérale « Mes filtres enregistrés » avec lien de connexion en visiteur, sans le texte d’aide retiré, y compris avec un tri secondaire dans le menu « + » à 1440 et 1280 px) et vérifier que le formulaire de recherche `/succes` reste sur une ligne avec ses styles d’origine, régler un critère puis se connecter avec Discord simulé et revenir avec le filtre conservé (redirection `next`), navigation accueil → combats et pages publiques principales, pages guides (hub, listes et pages détail donjon/classe/succès avec critères et ressources, y compris redirection d’une page hors limites et absence des expéditions en stock dans `/donjons`, la recherche et les fiches), palmarès tout temps et graphique compact d’activité (24 heures, 30 jours ou 365 jours, courbe continue, sans tableau de données), page `/soutenir` (lien de cagnotte, publicités absentes avant accord, chargement de l’iframe et du bloc Google AdSense après clic, consentement versionné avec date et persistance, masquage, CSP élargie uniquement sur cette page), badges d’un donjon (records généraux de vitesse, vitesse solo, niveau le plus bas en solo, moins de tours en solo et en groupe, records par classe en solo uniquement (vitesse, niveau le plus bas et moins de tours) avec classe sans solo, donjon sans solo, liens vers les combats et auteurs), badges visibles sur les combats de la bibliothèque et de la fiche combat, section « Badges de donjon » de la page auteur, palmarès des badges sur `/palmares` et tri de la bibliothèque par nombre de badges (`tri=badges-desc` / `tri=badges-asc`). Les fixtures publiques viennent du mock Supabase local. |
| `authenticated-journeys.spec.ts` | Parcours complet dans un vrai navigateur : se connecter via Discord simulé (case CGU, redirection `/auth/v1/authorize` puis échange PKCE `/auth/v1/token?grant_type=pkce`, aucun champ e-mail/mot de passe), vérifier la mention « Connecté via Discord », l’absence de champs e-mail/mot de passe et le premier login Discord sans profil (pseudo prérempli, lien « Voir mon profil public » masqué avant enregistrement puis affiché après), vérifier les notifications et le badge, tout marquer comme lu, personnaliser la bio et un lien du profil puis voir le profil public, suivre un auteur (compteur), retrouver l’auteur suivi dans le compte et ne plus le suivre, publier un combat (recherche de donjon, composition, succès, vidéo, description Markdown avec aperçu d’un titre et d’un tableau et absence du texte d’aide retiré, puis deux captures dans un seul champ, dont une grosse PNG convertie en WebP avec gain affiché, réordonnées avant envoi et écran de fin coché), ajouter un favori et vérifier son compteur, proposer un timecode en attente puis le retirer en tant que contributeur (avec refus 403 d’une validation par un non-auteur et invisibilité des propositions des autres), ajouter un timecode par titre en tant qu’auteur, valider puis refuser des propositions de contributeurs (nom discret sans date), signaler avec plusieurs motifs, ajouter puis supprimer un conseil communautaire sur une page donjon, vérifier l’absence de lien d’export sur le compte et que `/compte/export` répond 404, créer deux filtres de bibliothèque aux mêmes critères (Crâ, 10 tours max, tri), les sélectionner dans la liste déroulante, les appliquer puis les supprimer séparément (accessibilité axe du panneau comprise), retrouver le favori dans le compte, puis modifier sa publication (tours, description, réorganisation des captures existantes, suppression, ajout d’une capture et transfert de l’écran de fin sur la nouvelle capture, après un essai de fichier refusé qui ne perd pas les captures sélectionnées) et vérifier l’ordre et la mise à jour sur la fiche ; administration des signalements multi-motifs, vérification de l’onglet « Utilisateurs » sans adresse e-mail et de l’onglet « Soutenir » (création, modification et suppression d’un lien, d’une bannière et d’un bloc AdSense). |
| `library-load-more.spec.ts` | Bouton « Charger plus » avec 25 combats simulés : 20 affichés au départ, clic → 25 affichés et URL `?page=2`, puis rechargement de `?page=2` qui conserve les deux pages (contrat cumulatif côté serveur). Lance son propre mock (port 54325) et sa prévisualisation (port 4175). | Le test lance un serveur Supabase simulé local (`mock-supabase.ts`) sur un port dédié et une seconde prévisualisation sur `127.0.0.1:4174`. Il vérifie aussi l'accessibilité axe des pages connectées (`/compte`, `/publier`, fiche publiée, formulaire de modification, `/administration` avec un compte admin simulé) et la navigation clavier des onglets d'administration (flèches, Début/Fin, `role="tabpanel"`). Aucune donnée de production n'est utilisée. |
| `seo.spec.ts` | Balises Open Graph, Twitter et canonical de l'accueil et d'une fiche, image `/og-image.png` servie en PNG (1200×630), `noindex` sur une page privée, contenu de `robots.txt`, entrées de `sitemap.xml`, page 404 personnalisée et fiche introuvable. Les tests importent `SITE_URL` depuis `src/lib/seo.ts`. |
| `accessibility.spec.ts` | Axe-core (WCAG 2.0/2.1 A et AA) sur les pages publiques et privées accessibles sans compte (accueil, combats, fiche combat, auteur, statistiques dont les périodes 24 heures et 365 jours, guides, donjons, page donjon, classes, page classe, succès, page succès, palmarès, soutenir, publier, connexion, CGU, confidentialité, mentions légales, page 404). Vérifie aussi le mode sombre : bouton « Changer de thème », icônes lune/soleil, persistance `localStorage`, `theme-color`, couleur de fond et audit axe en sombre sur l’accueil, les combats, les statistiques, publier, connexion, guides, palmarès et soutenir, ainsi que la reprise et le suivi en direct de `prefers-color-scheme` par défaut. Le helper partagé `support.ts` vérifie sur chaque page auditée un seul `h1`, les images avec attribut `alt` et `main#contenu` ; le test contrôle le lien d'évitement au clavier, l'ordre des onglets (Palmarès juste à gauche de Statistiques) et `aria-current="page"`. |
| `mobile.spec.ts` | Émulation Pixel 7 tactile : absence de débordement horizontal sur 12 pages (dont guides, page donjon, page classe, page succès, palmarès et soutenir), filtres utilisables au toucher (`tap()`), 20 classes visibles sur plusieurs lignes sans défilement horizontal, taille tactile minimale de 36×36 px des contrôles principaux. |

## Audit d'accessibilité

Mesures en place :

- lien d'évitement « Aller au contenu principal » vers `main#contenu` focalisable, visible au clavier ;
- `aria-current="page"` sur la navigation, navigation nommée, landmark `main` ;
- un seul titre `h1` par page auditée, titres hiérarchisés ;
- textes alternatifs sur les images porteuses de sens ; images décoratives avec `alt=""` ; `hideOnError` pour les images externes cassées ;
- contrastes corrigés (`.notice`) et vérifiés par axe ;
- combobox de recherche utilisable au clavier (`aria-expanded`, `aria-activedescendant`, flèches, Entrée, Échap) ;
- onglets de `/administration` avec `role="tablist"`/`role="tab"`/`role="tabpanel"`, `aria-selected`, `aria-controls`, tabindex mobile et navigation par flèches, Début et Fin ;
- libellés associés aux champs, messages de statut/erreur avec `role="status"` ou `role="alert"` ;
- formulaires et boutons nommés, focus visible.

Limites de l'audit automatisé : axe-core détecte les violations techniques courantes mais ne remplace pas un test manuel avec un lecteur d'écran ni une vérification visuelle des contrastes sur tous les états. Un passage manuel reste recommandé avant une refonte importante :

1. Parcourir l'accueil, `/combats`, une fiche, `/connexion`, `/publier` et `/compte` uniquement au clavier (Tab, Maj+Tab, Entrée, Échap) : ordre logique, focus toujours visible, aucun piège.
2. Avec VoiceOver (macOS/iOS) ou NVDA (Windows) : navigation par titres et landmarks, annonce des filtres `aria-pressed`, des résultats, des erreurs de formulaire et du lien d'évitement.
3. Vérifier les contrastes des nouveaux états (survol, focus, désactivé, erreur) et le zoom navigateur à 200 %.

Les iframes vidéo tierces (YouTube/Dailymotion) peuvent contenir leurs propres attributs ARIA non conformes : ils ne dépendent pas de Dofight.

## SEO et partage

- `src/lib/components/Seo.svelte` et `src/lib/seo.ts` centralisent `title`, `description`, `robots`, `canonical`, Open Graph (`og:title`, `og:description`, `og:image`, `og:image:width/height/alt`, `og:url`, `og:type`, `og:locale`, `og:site_name`) et Twitter (`summary_large_image`).
- Image de partage statique : `static/og-image.png` (1200×630, servie à `/og-image.png`).
- Pages privées (`noindex`) : connexion, compte, publication, modification, administration, 404 et erreurs. Elles sont aussi exclues de `static/robots.txt` (`/compte`, `/administration`, `/connexion`, `/publier`, `/auth/`, `/api/`).
- `static/robots.txt` autorise le reste et pointe vers `https://dofight.vercel.app/sitemap.xml`.
- `src/routes/sitemap.xml/+server.ts` liste les pages publiques fixes (dont `/guides`, `/donjons`, `/classes`, `/succes`, `/palmares`), les donjons, classes et succès (via `listSitemapGuides`), les combats publics et les auteurs ayant au moins un combat public (via `listSitemapData`, avec `lastmod`), et exclut les pages privées.
- `src/routes/+error.svelte` affiche une page 404 claire (« Page introuvable ») avec des liens vers l'accueil, les combats et les statistiques, ainsi que d'autres erreurs (500/503) avec des liens de retour.

Après un déploiement, vérifier en production : `/`, `/og-image.png`, `/robots.txt`, `/sitemap.xml`, une URL inexistante (statut 404) et une fiche combat (balises OG et `canonical`).

## Tests sur de vrais téléphones

**État : non réalisés dans cet environnement de développement.** Aucun téléphone physique n'est disponible ici ; les tests Playwright en Pixel 7 émulé vérifient le tactile, l'absence de débordement horizontal et la taille des cibles, mais ne remplacent pas un essai réel (performances réseau, moteur Safari iOS, clavier virtuel, vidéo plein écran, etc.).

Mesure indicative de vitesse en émulation mobile (Lighthouse, Chromium headless, throttling mobile par défaut) sur `https://dofight.vercel.app` le 19 décembre 2026 : performance **99**, accessibilité **100**, bonnes pratiques **96**, SEO **100** ; FCP 1,0 s, LCP 1,0 s, TBT 100 ms, CLS 0, TTFB 20 ms. Cette mesure ne remplace pas un essai sur téléphone réel et doit être refaite après une évolution importante du front.

Checklist à faire sur au moins un iPhone (Safari récent) et un Android (Chrome récent), en Wi-Fi et en 4G/5G si possible :

- [ ] **Affichage** : accueil, `/combats`, fiche combat, profil auteur, statistiques, connexion, `/publier`, page 404 — en portrait et en paysage, sans débordement horizontal, textes lisibles, zoom autorisé.
- [ ] **Tactile** : filtres de classes, combobox de recherche, sélection de donjon/succès à cocher, champs de fourchettes, tri, bouton « Charger plus », favoris, timecodes, boutons et liens assez grands, pas de double-tap zoom gênant, défilement fluide.
- [ ] **Clavier mobile** : recherche de donjon et champs numériques (`inputmode`/type), suggestions non masquées par le clavier, case CGU et bouton « Continuer avec Discord », retour OAuth, validation des formulaires.
- [ ] **Vidéo** : lecture intégrée YouTube/Dailymotion, plein écran, rotation, reprise après verrouillage, lien « Ouvrir ».
- [ ] **Parcours** : se connecter, publier un combat (avec brouillon local), le modifier, se déconnecter ; vérifier les messages d'erreur et le retour réseau lent.
- [ ] **Vitesse** : mesurer avec Lighthouse en mode mobile ou WebPageTest (4G simulée/4G réelle), noter le TTFB, le LCP et le poids des images Dofindex ; vérifier que la page reste utilisable pendant le chargement des images.
- [ ] **Lecteur d'écran mobile (facultatif mais utile)** : VoiceOver sur iOS ou TalkBack sur Android sur l'accueil, `/combats`, une fiche et la connexion.
- [ ] Noter modèle, système, navigateur, réseau et résultat (ou créer une issue) pour suivre les corrections.

## Ajouter ou modifier un test

- Toute nouvelle règle de filtre/tri ou action serveur doit avoir un test Vitest dans `tests/unit` ou `tests/server`.
- Toute modification d'un parcours critique (connexion, publication, modification, filtres, liens) doit garder `tests/e2e/critical-journeys.spec.ts` et/ou `tests/e2e/authenticated-journeys.spec.ts` au vert.
- Une nouvelle page doit utiliser `<Seo>` (avec `noindex` si privée), avoir un seul `h1`, des `alt` corrects, et être ajoutée à `pagesToAudit` dans `tests/e2e/accessibility.spec.ts` si elle est publique.
- Ne jamais pointer les tests Playwright vers la base de production : le mode public utilise le serveur Supabase simulé local (port 54322) et le parcours authentifié sa propre instance du mock (port 54321).
