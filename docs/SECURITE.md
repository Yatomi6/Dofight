# Sécurité de Dofight

## Modèle de sécurité

- **Authentification** : Supabase Auth (mot de passe, e-mail confirmé). Les cookies de session sont `HttpOnly`, `Secure` en HTTPS et `SameSite=Lax`.
- **Autorisation en base** : Row Level Security (RLS) activée sur toutes les tables publiques. Les visiteurs lisent uniquement les publications `published = true` via la vue `fight_catalogue` (`security_invoker = true`). Chaque utilisateur ne lit et ne modifie que son profil et ses données.
- **Écriture des publications** : les inserts et mises à jour directs sur `fights`, `fight_participants` et `fight_achievements` sont révoqués. Ils passent obligatoirement par les fonctions serveur `create_fight(...)` et `update_fight(...)` (`security definer`) qui vérifient : utilisateur connecté, compte non banni, pseudo obligatoire, donjon réel, validation des champs, classes existantes, succès du bon donjon, limites anti-spam. La suppression de sa publication passe par la policy `own_fights_delete`.
- **Suppression de compte** : fonction `delete_own_account()` qui supprime les publications, signalements, profil puis le compte Auth de l'utilisateur courant ; l'application supprime aussi les fichiers de captures du compte dans le bucket `fight-screenshots`.
- **Administration** : appartenance à `public.admin_users`, vérifiée côté serveur (`requireAdmin`) et en base par `public.is_admin(auth.uid())` dans les policies. Un administrateur peut lire toutes les publications, profils, signalements et journaux ; modifier `published` et supprimer une publication ; gérer les signalements, bannissements et administrateurs.
- **Journal d'audit** : `public.admin_audit_log` enregistre via triggers toutes les modifications faites par un administrateur sur `classes`, `encounters`, `bosses`, `achievements`, `fights`, `admin_users`, `banned_users`, `fight_reports`. Lecture réservée aux administrateurs.
- **Signalements** : table `fight_reports` avec motifs multiples (`reasons text[]`, un ou plusieurs motifs parmi la liste validée), un signalement par utilisateur et par combat, 20 signalements maximum par 24 heures (trigger `limit_fight_reports`).
- **Favoris, temps forts, captures** : `fight_favorites` (RLS : chacun lit/ajoute/supprime ses propres favoris ; compteur public via RPC `get_fight_favorite_count`), `fight_timestamps` (lecture publique, ajout/suppression par leur auteur, 20 max par utilisateur et combat via trigger `limit_fight_timestamps`), `fight_screenshots` + bucket public `fight-screenshots` (upload/suppression par l'auteur du combat ou un admin, validation de taille et de signature PNG/JPEG/WebP côté serveur, stockage par chemin `fight_id/uuid.ext`).
- **Suivi d'auteurs, notifications et profil public** : `profiles.bio` (≤ 1000 caractères) et `profiles.links` (jsonb, ≤ 5 objets `{label, url}` http(s) sans identifiants ni espaces, uniques, revalidés au formulaire, à l'affichage et en base par `public.profile_links_valid(jsonb)` dans la contrainte `profiles_links_check` ; colonnes `bio`/`links` lisibles par `anon` uniquement via la policy de profil public). `author_follows` (RLS : chacun lit/ajoute/supprime ses propres suivis, pas de suivi de soi-même, FK profil/compte en cascade) et `user_notifications` (RLS : lecture et suppression de ses propres notifications, mise à jour limitée à `read_at` ; aucun grant insert, notifications créées uniquement par les triggers/RPC). `update_fight` compare les données cruciales (donjon, tours, durée, vidéo, composition normalisée, succès triés) et ignore la description ; le trigger `fight_notify_new` notifie les abonnés lors de la publication d'un donjon ; la RPC `notify_fight_screenshots` (authenticated, auteur ou admin) notifie les changements de captures.
- **Conseils et ressources communautaires** : table `guide_entries` (RLS : lecture publique, insertion limitée à `author_id = auth.uid()`, suppression par son auteur ou un admin ; aucun grant update). Le trigger `prepare_guide_entry` (`security definer`) exige un compte connecté non banni, une cible existante (donjon, classe ou succès), nettoie titre/texte/URL, impose 10 contributions maximum par utilisateur et par cible et 20 par 24 h ; les contraintes de forme imposent un titre ≤ 120 caractères, un texte ≤ 2000, un conseil sans URL et une ressource avec URL http(s) sans identifiants ni espaces (≤ 500). Les RPC `get_contributor_leaderboard`, `get_publication_timeline`, `list_public_achievements` et `count_public_achievements` sont des agrégats/lectures publiques en `security definer` (donjons publics uniquement, paramètres bornés).
- **Filtres enregistrés** : table `saved_filters` (RLS : lecture, insertion et suppression de ses propres filtres uniquement, aucun accès anonyme ni admin). Le trigger `prepare_saved_filter` exige `auth.uid() = user_id`, nettoie nom/query/résumé et impose nom 1–60 caractères, query 1–2000, résumé ≤ 500, unicité du nom par utilisateur (index unique insensible à la casse et aux espaces de bord) et 30 filtres maximum par compte. Les actions `/combats` vérifient la session et valident la query via `parseLibraryFilters`/`sanitizeLibraryFilters` avant insertion. Les filtres sont privés, supprimés en cascade avec le compte et inclus dans l'export JSON.
- **Anti-spam publications** : déclenché dans `create_fight` : 1 minute minimum entre deux publications, 5 publications par 24 heures, 100 publications maximum par compte (les administrateurs ne sont pas limités). Les comptes bannis ne peuvent ni publier ni signaler.
- **Pseudo** : unique (index unique insensible à la casse et aux espaces de bord), obligatoire pour publier (vérifié application + base).
- **En-têtes HTTP** (dans `src/hooks.server.ts`) : Content-Security-Policy, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `X-Frame-Options: DENY`, `Cross-Origin-Opener-Policy`, HSTS Vercel. Cache `private, no-store` sur les réponses HTML.
- **Redirections** : le paramètre `next` de `/auth/callback` et de `/connexion` n'accepte que des chemins internes commençant par `/` (pas de `//` ni `/\`), via `safeNextPath()`.
- **Formulaires** : les actions SvelteKit vérifient l'origine (protection CSRF intégrée). Les actions sensibles du compte (changement d'e-mail, mot de passe, suppression) redemandent le mot de passe actuel.

## Points de vigilance connus

- CSP utilise `'unsafe-inline'` pour les scripts et styles à cause des scripts d'hydratation SvelteKit et des styles en ligne. À durcir avec des nonces SvelteKit (`csp` config) quand le temps le permettra.
- `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET` et `SUPABASE_SECRET_KEY` ont été retirés des variables Vercel : l'application n'utilise que l'URL et la clé publiable (`src/env.ts`). Les secrets service_role restent uniquement locaux pour les scripts d'import.
- L'authentification et les emails dépendent de Supabase Auth et du SMTP : configurer Brevo et les limites de débit Supabase (voir `docs/EMAIL.md`).
- Pas encore de limitation de débit applicative sur les tentatives de connexion : Supabase Auth applique ses propres limites ; un CAPTCHA pourra être ajouté plus tard.
- Pas de second facteur (MFA) ni de journal des connexions.
- Les images du catalogue sont chargées depuis `api.dofindex.com` (autorisé dans la CSP `img-src`). Les captures sont servies par Supabase Storage (`https://*.supabase.co`, autorisé dans la CSP `img-src` avec `blob:` pour les aperçus locaux). Si Dofindex change de domaine, mettre à jour la CSP et prévoir un cache local.
- Les signalements ne sont pas anonymes : ils sont liés au compte connecté.

## Signaler une vulnérabilité

Écrire à l'adresse de contact indiquée dans les mentions légales (à compléter) sans publier de détail exploitable. Corriger, journaliser si nécessaire, puis avertir les utilisateurs si des données ont été exposées.

## Vérifications de sécurité à faire avant chaque mise en ligne

1. `npm run check` et `npm run build` passent.
2. Les migrations sont appliquées et `notify pgrst, 'reload schema'` envoyé.
3. Tester qu'un utilisateur non connecté ne peut pas créer de publication via l'API Supabase directe (permission refusée).
4. Vérifier les en-têtes avec `curl -sI https://dofight.vercel.app/`.
5. Se connecter en admin et vérifier que `/administration` répond, puis consulter le journal après une action test.
