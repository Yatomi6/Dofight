# TODO — Dofight

Mise à jour : décembre 2026.

## Fait récemment

- [x] Authentification Discord uniquement (migration `20261219003900_admin_users_without_email.sql`, appliquée en production) : suppression de l’inscription/connexion e-mail, des mots de passe Dofight, des routes mot de passe oublié/nouveau et de l’affichage/export de l’adresse e-mail ; `/connexion` propose un seul bouton « Continuer avec Discord » (OAuth Supabase PKCE, acceptation des CGU, retour `next` sûr), `/auth/callback` échange uniquement le code OAuth, `/compte` préremplit le pseudo depuis Discord et supprime le compte avec la confirmation `SUPPRIMER`, l’administration n’expose plus d’e-mail. Les visiteurs consultent tout le contenu public mais ne peuvent toujours rien créer, modifier, signaler, favoriser, suivre ou enregistrer sans compte. Configuration Discord/Supabase à faire par le propriétaire (voir `docs/AUTHENTIFICATION.md`).
- [x] Badges de donjon (migrations `20261219003800_dungeon_badges.sql` et `20261219004000_badge_leaderboards.sql`, appliquées en production) : RPC `get_dungeon_badges` et `get_all_dungeon_badges`, section « Badges du donjon » sur `/donjons/[id]`, badges affichés sur chaque combat concerné (bibliothèque, fiche combat, page auteur, compte, meilleurs combats), section « Badges de donjon » sur les pages auteur, palmarès des détenteurs de badges sur `/palmares` et tri « Plus / Moins de badges de donjon » dans la bibliothèque (`badge_count` dans la vue `fight_catalogue`). Badges généraux : combat le plus rapide toutes compositions, combat le plus rapide en solo, solo au niveau le plus bas toutes classes, moins de tours en solo et moins de tours en groupe (`20261219004100_badge_rules_turns.sql`, appliquée en production). Badges par classe en solo uniquement : combat le plus rapide en solo avec la classe et solo au niveau le plus bas de la classe ; les combats en groupe ne donnent aucun badge par classe. Calcul sur les combats publiés uniquement : vitesse par durée, tours puis ancienneté ; tours par tours, durée puis ancienneté ; niveau par niveau, tours puis ancienneté. Liens vers le combat et l’auteur, tests Vitest/Playwright, accessibilité et mobile.
- [x] Page « Soutenir Dofight » (migrations `20261219003600_support_page.sql` et `20261219003700_support_adsense.sql`, appliquées en production) : liens de cagnottes/soutien et publicités (iframe de réseau publicitaire, bannière cliquable ou Google AdSense) gérés dans l’onglet « Soutenir » de `/administration` (table `support_entries`, RLS admin en écriture, lecture publique des entrées actives, trigger d’audit, 100 entrées maximum, URL https uniquement). Les publicités sont chargées uniquement sur `/soutenir` et seulement après accord explicite du visiteur (consentement versionné avec date dans le navigateur, bouton pour masquer) ; CSP élargie aux sources https tierces et AdSense uniquement sur cette page ; lien dans le pied de page, sitemap et politique de confidentialité mis à jour.
- [x] Filtres de bibliothèque réutilisables (migration `20261219003500_saved_filters.sql`, appliquée en production) : un utilisateur connecté enregistre les critères actifs de `/combats` sous un nom (30 filtres max, nom unique par compte, query canonique sans pagination et résumé lisible avec donjon résolu), les applique en un clic par lien SSR, les supprime depuis le panneau « Mes filtres enregistrés » ; les visiteurs voient un lien de connexion ; export JSON enrichi (`saved_filters`).
- [x] Pages dédiées par donjon, classe et succès, conseils et ressources communautaires, palmarès et évolution des publications (migration `20261219003400_guides_leaderboards_timeline.sql`, appliquée en production) : hub `/guides`, listes `/donjons`, `/classes`, `/succes` (recherche paginée) et pages détail avec meilleurs combats publiés (tri durée/tours/niveau/date, pagination), conseils et ressources externes ajoutés/supprimés par leur auteur ou un admin (table `guide_entries`, trigger de validation et limites 10 par cible / 20 par 24 h, URL http(s) contrôlée), palmarès des contributeurs `/palmares` (semaine, mois, année, tout temps via `get_contributor_leaderboard`), graphique d’évolution mensuelle des publications 6/12/24 mois sur `/statistiques` (`get_publication_timeline`), index paginé des succès (`list_public_achievements`/`count_public_achievements`), sitemap étendu, export JSON des contributions. Migration complémentaire `20261219003450_guides_timeline_audit.sql` (chronologie bornée, trigger d’audit admin des contributions) appliquée en production.
- [x] Suivi d’auteurs et profil public personnalisable (migrations `20261219003200_author_follows_profile.sql` et `20261219003300_notify_screenshots_profile_links.sql`, appliquées en production) : bio et liens http(s) uniques (5 max) sur le profil public, validation des liens aussi en base (`profile_links_valid`), bouton suivre/ne plus suivre avec compteur d’abonnés, notifications des nouveaux combats publiés et des modifications cruciales (donjon, tours, durée, vidéo, composition, succès, captures d’écran — la description seule n’envoie rien), panneau notifications paginé (« Afficher plus ») et auteurs suivis dans « Mon compte », badge des notifications non lues dans le header, export JSON enrichi (bio, liens, suivis, notifications).
- [x] Fonctionnalités communautaires (migrations `20261219003000_community_features.sql` et `20261219003100_community_fixes.sql`, appliquées en production) : filtres par fourchettes de tours/durée/niveau, auteur tolérant aux accents, composition partielle ou exacte, succès multiples à cocher (cases à cocher du donjon choisi), bouton « Charger plus » (remplace la pagination numérique), favoris sauvegardés dans le compte avec compteur public, signalements multi-motifs, description en Markdown sûr avec timecodes cliquables vers le lecteur vidéo, temps forts communautaires horodatés sur les vidéos (ajout/suppression par les connectés), captures d’écran optionnelles dont écran de fin de combat (bucket public `fight-screenshots`, validation par signature, remplacement/suppression, nettoyage storage à la suppression d’une publication ou d’un compte), export enrichi (favoris, temps forts, captures, motifs).
- [x] Recherches dynamiques instantanées : bibliothèque `/combats` branchée sur l'endpoint combiné `/api/combats/search` (résultats + suggestions + succès du donjon en une requête parallèle, cache LRU avec TTL et clé normalisée, annulation, filtrage local exact si tout le catalogue tient sur la page, rendu local sans navigation SSR, URL synchronisée par `replaceState` et reprise sur erreur), publication avec catalogue compact de donjons préchargé (préchargement facultatif non bloquant) et filtrage local instantané, cache des détails et préchargement au survol, cache CDN public et fonctions Vercel déployées à Paris (`cdg1`) près de Supabase.
- [x] Qualité : tests automatisés Vitest (filtres, tris, sitemap, actions connexion Discord/publication/modification) et Playwright (filtres, recherche clavier, liens auteur/boss/succès, parcours connecté connexion → publication → modification avec Supabase simulé, SEO, 404, mobile tactile).
- [x] Accessibilité : lien d'évitement, `aria-current`, titres `h1` uniques, textes alternatifs, contrastes corrigés et audit axe WCAG A/AA automatisé sur les pages publiques et connectées (voir `docs/QUALITE.md`).
- [x] SEO et partage : balises Open Graph/Twitter avec image 1200×630, `robots.txt`, `sitemap.xml` dynamique et page 404 personnalisée avec liens de retour.
- [x] Vérifications mobiles en émulation Pixel 7 tactile (débordement horizontal, filtres au toucher, tailles tactiles) et mesure Lighthouse mobile de la production (performance 99, accessibilité 100, SEO 100, LCP 1,0 s) ; tests sur téléphones physiques à faire avec la checklist de `docs/QUALITE.md`.
- [x] Pages auteur : retrait du widget « Toi aussi, partage tes combats ».
- [x] Icônes des statistiques : images des boss dans « Donjons les plus publiés » et « Durées moyennes par donjon », trophée devant « Durée moyenne par succès » et icône en jeu de l'onglet Amis devant « Durée moyenne par taille de groupe » (`get_public_statistics` enrichie).
- [x] Bibliothèque : sélection multiple de classes (toutes requises), tris par nombre de personnages et par niveau minimum/maximum des personnages, nombre de personnages et plage de niveaux affichés sur chaque ligne.
- [x] Correction de la sélection d'un donjon dans la bibliothèque (boucle de redirection quand la recherche contenait des espaces) ; le filtre « Succès » du donjon choisi est de nouveau accessible, avec un texte d'aide quand aucun donjon n'est sélectionné.
- [x] Statistiques détaillées : donjons les plus publiés, durées moyennes par donjon, classe, succès, taille de groupe et niveau de donjon (RPC `get_public_statistics`).
- [x] Profil auteur enrichi : avatar, date d'inscription, statistiques, classes favorites et trophées avec progression ; lien vers le profil public depuis « Mon compte ».
- [x] Avertissement non bloquant en cas de doublon de lien vidéo dans le formulaire de publication (`/api/combats/check-video`, exclusion de la publication en cours d'édition).
- [x] Bibliothèque paginée côté serveur (20 par page, filtres SQL sur la vue) et état complet dans l'URL (`page` inclus).
- [x] Vue `fight_catalogue` enrichie (class_id, images, identifiants des succès, texte de recherche normalisé) et RPC `search_dungeons` / `count_dungeons` / `get_public_stats` ; plus de correspondance par nom dans l'application.
- [x] `/publier` et l'édition allégés : recherche de donjons via `/api/dungeons`, détails via `/api/dungeons/[id]` ; `/api/catalogue` paginé et allégé.
- [x] Accueil limité aux 3 derniers combats ; page auteur filtrée en base ; statistiques agrégées en SQL.
- [x] Composant `SearchCombobox` partagé (bibliothèque + publication), `FightRow` unique, styles découpés dans `src/lib/styles/`, repli visuel `hideOnError` pour les images externes.
- [x] Types publics centralisés (`PUBLIC_FIGHT_KINDS`), import Dofindex avec `--dry-run` et journal `catalogue_imports`, documentation d'architecture dans `AGENTS.md`.
- [x] Administrateur `87e04ad3-ec47-493b-821b-91c7387930b4` ajouté à `admin_users`.
- [x] Administration complète : publications (masquer/publier/supprimer), signalements, utilisateurs (suspendre/réactiver), catalogue, administrateurs, journal d'audit.
- [x] Journal d'audit des modifications d'administration (table + triggers + onglet Journal).
- [x] Outils de modération : signalement depuis une fiche combat (1 par combat/utilisateur, 20/24 h), traitement des signalements, suspension de compte.
- [x] Limites anti-spam en base : 60 s entre publications, 5/24 h, 100 au total.
- [x] Publications créées et modifiées via RPC sécurisées (`create_fight`, `update_fight`), écritures directes interdites.
- [x] Suppression de ses publications depuis « Mon compte ».
- [x] Pseudo unique (insensible à la casse/espaces) et obligatoire pour publier.
- [x] Comptes via Discord OAuth uniquement, suppression de compte avec confirmation `SUPPRIMER`, export des données.
- [x] En-têtes de sécurité (CSP, nosniff, Referrer-Policy, Permissions-Policy, X-Frame-Options, COOP).
- [x] Pages légales (`/mentions-legales`, `/confidentialite`, `/cgu`), acceptation des CGU avant la connexion Discord, liens en pied de page.
- [x] Fonction `delete_own_account()` et fonction de santé `/api/health`.
- [x] CI GitHub Actions (`check` + `build`), documentation (`docs/`), ce `TODO.md`.

## À faire par le propriétaire du projet (bloquants avant ouverture publique)

- [ ] **Configurer Discord OAuth dans Supabase** : créer l’application Discord, activer le provider Discord et déclarer les URL de redirection (suivre `docs/AUTHENTIFICATION.md`). Sans cela, `/connexion` ne peut pas ouvrir Discord. Désactiver aussi le provider e-mail dans Supabase.
- [ ] **Lier l’administrateur historique à Discord** : l’ancien compte e-mail ne peut plus se connecter ; ajouter l’identifiant du nouveau compte Discord dans `public.admin_users` puis retirer l’ancien si nécessaire.
- [ ] **Compléter les mentions légales et la confidentialité** : identité de l'éditeur (Yatomi), région Supabase (Paris, Union européenne) et durée de conservation des journaux (12 mois, purge automatique) renseignées ; il reste l'adresse e-mail de contact dédiée à créer et à ajouter (voir `docs/LEGAL.md`).
- [ ] **Vérifier les URL de redirection Discord/Supabase** : `https://dofight.vercel.app/auth/callback` et `http://localhost:5173/auth/callback` (URL exactes, le retour `next` passe par un cookie court ; voir `docs/AUTHENTIFICATION.md`).
- [x] **Retirer `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET` et `SUPABASE_SECRET_KEY` des variables d'exécution Vercel** : fait (l'application ne s'en sert pas ; les garder seulement en local pour les scripts).
- [ ] **Tester le parcours réel** : connexion Discord → pseudo → publication → modification → signalement → modération → suppression de compte, avec un vrai compte Discord.

## Exploitation et fiabilité

- [ ] Planifier l'import Dofindex (cron Vercel/GitHub Action avec secret `SUPABASE_SERVICE_ROLE_KEY` ou bouton admin) et alerter en cas d'échec ; prévoir une purge contrôlée des entrées obsolètes (les suppressions peuvent être bloquées par des combats existants).
- [ ] Créer un projet Supabase de **staging** séparé et y appliquer toutes les migrations ; ne plus développer sur la base de production.
- [ ] Brancher le dépôt GitHub sur Vercel pour les déploiements automatiques (preview + production sur `main`) et protéger `main`.
- [ ] Activer et vérifier les **sauvegardes** Supabase ; tester une restauration sur staging ; documenter la fréquence.
- [ ] Mettre en place une supervision de `/api/health` (UptimeRobot/Better Stack gratuit) avec alerte e-mail.
- [ ] Ajouter un suivi d'erreurs (Sentry ou équivalent gratuit).
- [ ] Vérifier les quotas Supabase/Vercel et les limites Auth (rate limits Supabase) après configuration Discord OAuth.
- [ ] Définir une procédure de rollback de déploiement (Vercel rollback) et la tester.

## Sécurité (améliorations)

- [ ] Purger les vieilles lignes de `catalogue_imports` ou définir une durée de conservation (aujourd'hui conservées indéfiniment, accès réservé au service_role).
- [ ] Remplacer `'unsafe-inline'` de la CSP par des nonces SvelteKit (`csp` config) pour scripts et styles.
- [ ] Ajouter un CAPTCHA sur les actions sensibles (publication, contribution) si le spam devient un problème.
- [ ] Ajouter une limitation de débit serveur sur les tentatives de connexion et actions de compte.
- [ ] Journaliser les connexions et ajouter la MFA (option Supabase).
- [ ] Auditer les policies RLS après chaque migration (script de vérification à automatiser).
- [ ] Prévoir un cache/proxy local pour les images Dofindex (et mettre la CSP à jour) ; en attendant, les images cassées sont masquées par `hideOnError`.
- [x] Liste des combats paginée côté serveur et filtres en SQL (PostgREST coupe à 1000 lignes).
- [ ] Paginer le catalogue de l'onglet Administration (références complètes encore envoyées au client admin uniquement) et la recherche admin si le volume augmente.

## Produit et qualité

- [x] Suppression des combats et rencontres de démonstration et de tout ce qui y est lié : données supprimées en base (migration `20261219002900_remove_demos.sql`), colonne `is_demo` retirée, vue et RPC reconstruites sans démonstration, repli local `src/lib/fights.ts`, badges, champ d'administration, code et tests associés retirés ; sans Supabase, les listes publiques sont vides.
- [x] Synchroniser tous les filtres de la bibliothèque avec l'URL (`q`, `donjon`, `achievement`, `member` répétable, `tri` répétable pour plusieurs tris cumulés, `page`).
- [ ] Réactiver les quêtes plus tard : modifier `PUBLIC_FIGHT_KINDS` dans `src/lib/catalogue.ts` et créer une migration pour les RPC `create_fight`/`update_fight`, `search_dungeons` et `get_public_stats` (filtre `Donjon` en dur en base).
- [ ] Tester le site sur de vrais téléphones (iOS Safari et Android Chrome, tactile, vitesse, affichage, vidéo) avec la checklist de `docs/QUALITE.md` — non réalisé dans l'environnement de développement sans appareil physique (seule la mesure Lighthouse mobile en émulation a été faite).
- [ ] Faire un passage manuel avec un lecteur d'écran (VoiceOver/NVDA) et vérifier les contrastes des nouveaux états (survol, focus, désactivé, erreur) — l'audit axe automatisé est en place, voir `docs/QUALITE.md`.
- [x] Extraire les composants dupliqués : `SearchCombobox`, `FightRow`, styles découpés dans `src/lib/styles/`.
- [ ] Regrouper dans un helper l'état et le debounce des suggestions (ouverture, clavier, fetch) encore gérés dans `combats/+page.svelte` et `PublicationForm.svelte` ; `SearchCombobox` ne partage pour l'instant que le rendu.
- [ ] Si le volume dépasse quelques milliers de combats : ajouter `pg_trgm` + index GIN sur le texte de recherche (le filtre `ilike`/`strpos` reste séquentiel aujourd'hui).
- [ ] Style plus « DOFUS » (parchemin/or) si souhaité.

## Mise à jour de la documentation

- [x] `AGENTS.md` créé (architecture, vue/RPC, API, pagination, conventions) ; `README.md`, `docs/TRAVAILLER.md` et ce `TODO.md` mis à jour.
- [ ] Mettre à jour `docs/` et ce `TODO.md` à chaque changement de règle métier, de limite ou de procédure.
- [x] `docs/QUALITE.md` créé (tests, accessibilité, SEO/partage, checklist mobile réelle) ; `AGENTS.md`, `README.md` et `docs/TRAVAILLER.md` mis à jour.
- [ ] Ne jamais committer de secrets ni de données personnelles (jetons, secrets Discord/OAuth, adresses e-mail).
