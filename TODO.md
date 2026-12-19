# TODO — Dofight

Mise à jour : décembre 2026.

## Fait récemment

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

- [ ] Créer un projet Supabase de **staging** séparé et y appliquer toutes les migrations ; ne plus développer sur la base de production.
- [ ] Brancher le dépôt GitHub sur Vercel pour les déploiements automatiques (preview + production sur `main`) et protéger `main`.
- [ ] Activer et vérifier les **sauvegardes** Supabase ; tester une restauration sur staging ; documenter la fréquence.
- [ ] Mettre en place une supervision de `/api/health` (UptimeRobot/Better Stack gratuit) avec alerte e-mail.
- [ ] Ajouter un suivi d'erreurs (Sentry ou équivalent gratuit).
- [ ] Vérifier les quotas Supabase/Vercel et les limites Auth (rate limits Supabase) après configuration SMTP.
- [ ] Définir une procédure de rollback de déploiement (Vercel rollback) et la tester.

## Sécurité (améliorations)

- [ ] Remplacer `'unsafe-inline'` de la CSP par des nonces SvelteKit (`csp` config) pour scripts et styles.
- [ ] Ajouter un CAPTCHA (Turnstile/hCaptcha) sur l'inscription et la connexion si le spam devient un problème.
- [ ] Ajouter une limitation de débit serveur sur les tentatives de connexion et actions de compte.
- [ ] Journaliser les connexions et ajouter la MFA (option Supabase).
- [ ] Auditer les policies RLS après chaque migration (script de vérification à automatiser).
- [ ] Prévoir un cache/proxy local pour les images Dofindex (et mettre la CSP à jour).
- [ ] Si le trafic augmente : passer la liste des combats à une pagination serveur (PostgREST coupe à 1000 lignes) et la recherche d'admin/partenaire côté serveur.

## Produit et qualité

- [ ] Supprimer ou masquer les 2 combats de démonstration quand du contenu réel existe, et les exclure des statistiques.
- [ ] Synchroniser tous les filtres de la bibliothèque avec l'URL (actuellement q, donjon, achievement, member, tri sont déjà dans l'URL).
- [ ] Ajouter des tests automatisés : parcours publication/modération/compte, RPC de sécurité, formatage des dates.
- [ ] Vérifier l'accessibilité (audit axe/Lighthouse, navigation clavier, contrastes) et le rendu mobile réel.
- [ ] Pages 404 personnalisée, `robots.txt`, `sitemap.xml`, Open Graph.
- [ ] Extraire les composants dupliqués restants (combobox de recherche).
- [ ] Style plus « DOFUS » (parchemin/or) si souhaité.

## Mise à jour de la documentation

- [ ] Mettre à jour `docs/` et ce `TODO.md` à chaque changement de règle métier, de limite ou de procédure.
- [ ] Ne jamais committer de secrets ni de données personnelles (e-mails d'utilisateurs, jetons).
