# TODO — Dofight

Mise à jour : décembre 2026.

## Fait récemment

- [x] Pages auteur : retrait du widget « Toi aussi, partage tes combats ».
- [x] Icônes des statistiques : images des boss dans « Durées moyennes par donjon », trophées dans « Durée moyenne par succès » et icône en jeu de l'onglet Amis pour la taille de groupe (`get_public_statistics` enrichie).
- [x] Bibliothèque : sélection multiple de classes (toutes requises), tris par nombre de personnages et par niveau minimum/maximum des personnages, nombre de personnages et plage de niveaux affichés sur chaque ligne.
- [x] Correction de la sélection d'un donjon dans la bibliothèque (boucle de redirection quand la recherche contenait des espaces) ; le filtre « Succès » du donjon choisi est de nouveau accessible, avec un texte d'aide quand aucun donjon n'est sélectionné.
- [x] Statistiques détaillées : donjons les plus publiés, durées moyennes par donjon, classe, succès, taille de groupe et niveau de donjon (RPC `get_public_statistics`, démos exclues).
- [x] Profil auteur enrichi : avatar, date d'inscription, statistiques, classes favorites et trophées avec progression ; lien vers le profil public depuis « Mon compte ».
- [x] Avertissement non bloquant en cas de doublon de lien vidéo dans le formulaire de publication (`/api/combats/check-video`, exclusion de la publication en cours d'édition).
- [x] Bibliothèque paginée côté serveur (20 par page, filtres SQL sur la vue) et état complet dans l'URL (`page` inclus).
- [x] Vue `fight_catalogue` enrichie (class_id, images, identifiants des succès, texte de recherche normalisé) et RPC `search_dungeons` / `count_dungeons` / `get_public_stats` ; plus de correspondance par nom dans l'application.
- [x] `/publier` et l'édition allégés : recherche de donjons via `/api/dungeons`, détails via `/api/dungeons/[id]` ; `/api/catalogue` paginé et allégé.
- [x] Accueil limité aux 3 derniers combats ; page auteur filtrée en base ; statistiques agrégées en SQL avec démos exclues des classes.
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
- [x] Mot de passe oublié, nouveau mot de passe, changement d'e-mail, changement de mot de passe, suppression de compte, export des données.
- [x] En-têtes de sécurité (CSP, nosniff, Referrer-Policy, Permissions-Policy, X-Frame-Options, COOP).
- [x] Pages légales (`/mentions-legales`, `/confidentialite`, `/cgu`), acceptation des CGU à l'inscription, liens en pied de page.
- [x] Fonction `delete_own_account()` et fonction de santé `/api/health`.
- [x] CI GitHub Actions (`check` + `build`), documentation (`docs/`), ce `TODO.md`.

## À faire par le propriétaire du projet (bloquants avant ouverture publique)

- [ ] **Configurer SMTP Brevo dans Supabase** (gratuit, 300 e-mails/jour) : suivre `docs/EMAIL.md`. Sans cela, les inscriptions publiques, mots de passe oubliés et changements d'e-mail n'envoient pas d'e-mail.
- [ ] **Compléter les mentions légales et la confidentialité** : identité de l'éditeur, e-mail de contact, région Supabase, durée de conservation des journaux (voir `docs/LEGAL.md`).
- [ ] **Vérifier les URL de redirection Supabase** : `https://dofight.vercel.app/auth/callback` et variantes `?next=...`, plus `http://localhost:5173/auth/callback` (voir `docs/EMAIL.md`).
- [ ] **Retirer `SUPABASE_SERVICE_ROLE_KEY` et `SUPABASE_JWT_SECRET` des variables d'exécution Vercel** si l'application ne s'en sert pas (les garder seulement en local pour les scripts). Vérifier dans Vercel → Settings → Environment Variables.
- [ ] **Tester le parcours réel** : inscription → e-mail → connexion → pseudo → publication → modification → signalement → modération → changement d'e-mail/mot de passe → mot de passe oublié → suppression de compte, avec un vrai e-mail.

## Exploitation et fiabilité

- [ ] Planifier l'import Dofindex (cron Vercel/GitHub Action avec secret `SUPABASE_SERVICE_ROLE_KEY` ou bouton admin) et alerter en cas d'échec ; prévoir une purge contrôlée des entrées obsolètes (les suppressions peuvent être bloquées par des combats existants).
- [ ] Créer un projet Supabase de **staging** séparé et y appliquer toutes les migrations ; ne plus développer sur la base de production.
- [ ] Brancher le dépôt GitHub sur Vercel pour les déploiements automatiques (preview + production sur `main`) et protéger `main`.
- [ ] Activer et vérifier les **sauvegardes** Supabase ; tester une restauration sur staging ; documenter la fréquence.
- [ ] Mettre en place une supervision de `/api/health` (UptimeRobot/Better Stack gratuit) avec alerte e-mail.
- [ ] Ajouter un suivi d'erreurs (Sentry ou équivalent gratuit).
- [ ] Vérifier les quotas Supabase/Vercel et les limites Auth (rate limits Supabase) après configuration SMTP.
- [ ] Définir une procédure de rollback de déploiement (Vercel rollback) et la tester.

## Sécurité (améliorations)

- [ ] Purger les vieilles lignes de `catalogue_imports` ou définir une durée de conservation (aujourd'hui conservées indéfiniment, accès réservé au service_role).
- [ ] Remplacer `'unsafe-inline'` de la CSP par des nonces SvelteKit (`csp` config) pour scripts et styles.
- [ ] Ajouter un CAPTCHA (Turnstile/hCaptcha) sur l'inscription et la connexion si le spam devient un problème.
- [ ] Ajouter une limitation de débit serveur sur les tentatives de connexion et actions de compte.
- [ ] Journaliser les connexions et ajouter la MFA (option Supabase).
- [ ] Auditer les policies RLS après chaque migration (script de vérification à automatiser).
- [ ] Prévoir un cache/proxy local pour les images Dofindex (et mettre la CSP à jour) ; en attendant, les images cassées sont masquées par `hideOnError`.
- [x] Liste des combats paginée côté serveur et filtres en SQL (PostgREST coupe à 1000 lignes).
- [ ] Paginer le catalogue de l'onglet Administration (références complètes encore envoyées au client admin uniquement) et la recherche admin si le volume augmente.

## Produit et qualité

- [x] Exclure les combats de démonstration des statistiques de classes (`get_public_stats`) et les signaler ; les retirer ou les masquer reste à faire dès qu'il y a assez de contenu réel.
- [ ] Supprimer ou masquer les 2 combats de démonstration quand du contenu réel existe (ils sont déjà exclus des statistiques de classes).
- [x] Synchroniser tous les filtres de la bibliothèque avec l'URL (`q`, `donjon`, `achievement`, `member` répétable, `tri` répétable pour plusieurs tris cumulés, `page`).
- [ ] Réactiver les quêtes plus tard : modifier `PUBLIC_FIGHT_KINDS` dans `src/lib/catalogue.ts` et créer une migration pour les RPC `create_fight`/`update_fight`, `search_dungeons` et `get_public_stats` (filtre `Donjon` en dur en base).
- [ ] Qualité : ajouter des tests automatisés des parcours critiques (connexion, publication, édition, filtres, liens auteur/boss/succès), faire un audit d'accessibilité et tester sur de vrais téléphones.
- [ ] SEO et partage : ajouter les balises Open Graph avec image, `robots.txt`, `sitemap.xml` et une page 404 personnalisée.
- [x] Extraire les composants dupliqués : `SearchCombobox`, `FightRow`, styles découpés dans `src/lib/styles/`.
- [ ] Regrouper dans un helper l'état et le debounce des suggestions (ouverture, clavier, fetch) encore gérés dans `combats/+page.svelte` et `PublicationForm.svelte` ; `SearchCombobox` ne partage pour l'instant que le rendu.
- [ ] Si le volume dépasse quelques milliers de combats : ajouter `pg_trgm` + index GIN sur le texte de recherche (le filtre `ilike`/`strpos` reste séquentiel aujourd'hui).
- [ ] Style plus « DOFUS » (parchemin/or) si souhaité.

## Mise à jour de la documentation

- [x] `AGENTS.md` créé (architecture, vue/RPC, API, pagination, conventions) ; `README.md`, `docs/TRAVAILLER.md` et ce `TODO.md` mis à jour.
- [ ] Mettre à jour `docs/` et ce `TODO.md` à chaque changement de règle métier, de limite ou de procédure.
- [ ] Ne jamais committer de secrets ni de données personnelles (e-mails d'utilisateurs, jetons).
