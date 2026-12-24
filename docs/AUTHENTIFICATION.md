# Authentification Google

Dofight utilise uniquement Google (OAuth 2.0 via Supabase Auth) pour créer les comptes et se connecter. Il n’y a ni inscription par e-mail, ni mot de passe Dofight, ni e-mail transactionnel (SMTP) à configurer. Les visiteurs consultent tout le contenu public sans compte ; publier, modifier, signaler, favoriser, suivre un auteur, enregistrer un filtre, proposer un conseil ou une ressource et supprimer son compte exigent une session Google.

## Fonctionnement dans l’application

- `/connexion` : case d’acceptation des CGU versionnées et bouton « Continuer avec Google » (action POST `?/google`). Le serveur enregistre le chemin de retour `next` dans un cookie court (`dofight_oauth_next`) et la version acceptée dans `dofight_oauth_terms` (`HttpOnly`, `SameSite=Lax`, 10 minutes, chemin `/auth/callback`), puis appelle `signInWithOAuth({ provider: 'google', options: { redirectTo: `${origin}/auth/callback` } })` avec le flux PKCE de `@supabase/ssr` (vérificateur dans un cookie `HttpOnly`).
- Supabase redirige vers Google puis revient sur `/auth/callback` (URL exacte, sans paramètre dans `redirect_to`).
- `/auth/callback` lit le cookie de retour et le cookie de version des CGU, échange uniquement le code OAuth (`exchangeCodeForSession`), appelle la RPC `accept_terms` si le cookie `dofight_oauth_terms` est présent (échec ou absence non bloquants), crée automatiquement le profil public au premier retour (pseudo suggéré par le compte Google, suffixe si déjà pris, sauf si les inscriptions sont suspendues), supprime les cookies courts, puis redirige vers `next` (chemin interne validé par `safeNextPath`, défaut `/compte`) ou vers `/connexion?erreur=oauth`.
- Seules les sessions dont `app_metadata.provider` vaut `google` sont acceptées (`isAllowedOAuthUser`). Aucun autre fournisseur n’est autorisé.
- Les acceptations sont stockées dans `terms_acceptances` (une ligne par compte, version datée `AAAA-MM-JJ`). La version en vigueur est `TERMS_VERSION` (`2026-12-22`) ; un bandeau dans le layout invite un compte connecté à lire et accepter une version plus récente depuis `/cgu` (action `?/acceptTerms`, RPC `accept_terms`). Les profils existants ont été backfillés à la version du 22 décembre 2026.
- `/compte` : le pseudo est prérempli avec le nom fourni par Google s’il n’y a pas encore de profil ; l’utilisateur enregistre son pseudo unique. Aucune adresse e-mail n’est affichée ni utilisée. La suppression du compte demande seulement la confirmation `SUPPRIMER` et ne supprime pas le compte Google.
- `/compte` et `admin_list_users()` n’exposent pas l’adresse e-mail.
- **Avatar Google** : Supabase Auth place l’avatar du compte dans `raw_user_meta_data` (`avatar_url`, avec repli `picture`). La colonne publique `profiles.avatar_url` est remplie et resynchronisée automatiquement par les triggers `fill_profile_avatar` et `sync_profile_avatar_from_auth`. Les URL publiques `https://lh*.googleusercontent.com/...` valides sont conservées (les anciennes URL `https://cdn.discordapp.com/...` restent tolérées par compatibilité) ; l’application affiche cette photo à côté du pseudo de l’auteur partout où il apparaît (repli sur les initiales si l’image échoue), et la CSP autorise `https://*.googleusercontent.com` dans `img-src`. L’avatar est public lorsque le profil l’est (au moins un combat publié), comme le pseudo, la bio et les liens.
- Le fournisseur Google de Supabase demande par défaut les scopes `email` et `profile` : Supabase Auth peut donc recevoir l’adresse e-mail associée au compte Google pour l’authentification. Dofight ne l’affiche pas et ne l’utilise pas dans ses fonctionnalités.
- Les routes `/mot-de-passe-oublie`, `/nouveau-mot-de-passe` et la connexion Discord ont été supprimées.

## Configuration Google (une fois par environnement)

Chaque environnement (production et préproduction) utilise sa propre application Google Cloud / projet OAuth distinct : ne jamais réutiliser le client de production pour le staging.

1. Créer un projet sur <https://console.cloud.google.com/> puis, dans **API et services → Écran de consentement OAuth**, configurer le type d’application et les informations demandées. Ajouter le domaine du site comme domaine autorisé et l’adresse du propriétaire dans les utilisateurs de test si l’application reste en mode Test.
2. Dans **API et services → Identifiants**, créer un **ID client OAuth 2.0** de type « Application Web ».
3. Ajouter l’URI de redirection autorisée correspondant à l’environnement :
   - Production : `https://kxjwnauxlysevrqeozfv.supabase.co/auth/v1/callback`
   - Staging : `https://wcdldapphstxvqbctgni.supabase.co/auth/v1/callback`
4. Copier le **Client ID** et le **Client Secret** dans Supabase (**Authentication → Providers → Google**), puis enregistrer. Les secrets ne vont jamais dans le dépôt ni dans une variable publique.

## Configuration Supabase (une fois par environnement)

- **Production** (`kxjwnauxlysevrqeozfv`) :
  - Site URL : `https://dofight.vercel.app`
  - Redirect URLs : `https://dofight.vercel.app/auth/callback` et `http://localhost:5173/auth/callback`.
- **Staging** (`wcdldapphstxvqbctgni`) :
  - Site URL : `https://dofight-git-staging-yatomis-projects.vercel.app`
  - Redirect URLs : `https://dofight-git-staging-yatomis-projects.vercel.app/auth/callback` et `http://localhost:5173/auth/callback` (le développement local pointe vers le staging).
  - Provider Google à activer avec un client distinct de la production.

Dans les deux environnements :

1. **Authentication → Providers** : seul le provider Google doit être activé, avec le Client ID et le Client Secret de l’environnement. Désactiver tous les autres providers (Discord, e-mail, etc.).
2. **Authentication → URL Configuration** : ces URL exactes suffisent, car le chemin de retour `next` passe par le cookie court et non par `redirect_to` ; le flux PKCE et la validation `safeNextPath` sont gérés par l’application.
3. **Authentication → Sign In / Providers** : désactiver le provider e-mail pour n’autoriser que Google. Le code n’utilise ni mot de passe ni OTP e-mail.
4. Aucun SMTP personnalisé n’est nécessaire : Dofight n’envoie pas d’e-mails liés aux comptes.

## Administrateur

En production, le compte Google du propriétaire (`dofightsite@gmail.com`) est l’unique membre de `public.admin_users`. Pour ajouter ou retirer un administrateur, utiliser l’onglet « Administrateurs » de `/administration` (ou `public.admin_users` en SQL). En préproduction, l’administrateur est le compte fictif `[TEST] Administrateur` créé par `supabase/seeds/staging.sql`. La récupération d’accès et le relais de confiance sont décrits dans `docs/ACCES.md`.

## Vérification locale

Les tests Playwright simulent le provider Google (`/auth/v1/authorize` et `/auth/v1/token?grant_type=pkce`) dans `tests/e2e/mock-supabase.ts` : aucun secret Google n’est requis pour `npm test`.
