# Authentification (Discord et Google)

**[Phase B en production](FIABILITE.md)** · La demande de suppression persiste jusqu’au nettoyage complet. La dernière étape retire l’identité Auth et demande la déconnexion globale.

Dofight utilise Discord ou Google (OAuth 2.0 via Supabase Auth) pour créer les comptes et se connecter. Il n’y a ni inscription par e-mail, ni mot de passe Dofight, ni e-mail transactionnel (SMTP) à configurer. Les visiteurs consultent tout le contenu public sans compte ; publier, modifier, signaler, favoriser, suivre un auteur, enregistrer un filtre, proposer un conseil ou une ressource et supprimer son compte exigent une session Discord ou Google.

## Fonctionnement dans l’application

- `/connexion` : case d’acceptation des CGU versionnées et deux boutons « Continuer avec Discord » (action POST `?/discord`) et « Continuer avec Google » (action POST `?/google`). Le serveur enregistre le chemin de retour `next` dans un cookie court (`dofight_oauth_next`) et la version acceptée dans `dofight_oauth_terms` (`HttpOnly`, `SameSite=Lax`, 10 minutes, chemin `/auth/callback`), puis appelle `signInWithOAuth({ provider, options: { redirectTo: `${origin}/auth/callback` } })` avec le flux PKCE de `@supabase/ssr` (vérificateur dans un cookie `HttpOnly`).
- Supabase redirige vers Discord ou Google puis revient sur `/auth/callback` (URL exacte, sans paramètre dans `redirect_to`).
- `/auth/callback` lit le cookie de retour et le cookie de version des CGU, échange uniquement le code OAuth (`exchangeCodeForSession`), appelle la RPC `accept_terms` si le cookie `dofight_oauth_terms` est présent (échec ou absence non bloquants), supprime les deux cookies courts, puis redirige vers `next` (chemin interne validé par `safeNextPath`, défaut `/compte`) ou vers `/connexion?erreur=oauth`.
- Les acceptations sont stockées dans `terms_acceptances` (une ligne par compte, version datée `AAAA-MM-JJ`). La version en vigueur est `TERMS_VERSION` (`2026-12-22`) ; un bandeau dans le layout invite un compte connecté à lire et accepter une version plus récente depuis `/cgu` (action `?/acceptTerms`, RPC `accept_terms`). Les profils existants ont été backfillés à la version du 22 décembre 2026.
- `/compte` : le pseudo est prérempli avec le nom fourni par Discord ou Google s’il n’y a pas encore de profil ; l’utilisateur enregistre son pseudo unique. Aucune adresse e-mail n’est affichée ni utilisée. La suppression du compte demande seulement la confirmation `SUPPRIMER` et ne supprime ni le compte Discord ni le compte Google.
- `/compte` et `admin_list_users()` n’exposent pas l’adresse e-mail.
- **Avatar Discord ou Google** : Supabase Auth place l’avatar du compte dans `raw_user_meta_data` (`avatar_url`, avec repli `picture`). La colonne publique `profiles.avatar_url` est remplie et resynchronisée automatiquement par les triggers `fill_profile_avatar` (avant insertion/mise à jour du profil) et `sync_profile_avatar_from_auth` (quand Discord modifie les métadonnées du compte). Seules les URL `https://cdn.discordapp.com/...` et `https://lh*.googleusercontent.com/...` valides sont conservées ; l’application affiche cette photo à côté du pseudo de l’auteur partout où il apparaît (repli sur les initiales si l’image échoue), et la CSP autorise `https://cdn.discordapp.com` et `https://*.googleusercontent.com` dans `img-src`. L’avatar est public lorsque le profil l’est (au moins un combat publié), comme le pseudo, la bio et les liens.
- Les routes `/mot-de-passe-oublie` et `/nouveau-mot-de-passe` ont été supprimées.

Les providers Discord et Google de Supabase demandent par défaut les scopes d’identité et d’e-mail : Supabase Auth peut donc recevoir l’adresse e-mail associée au compte pour l’authentification. Dofight ne l’affiche pas et ne l’utilise pas dans ses fonctionnalités.

## Configuration Discord (une fois par environnement)

Chaque environnement (production et préproduction) utilise sa propre application Discord : ne jamais réutiliser l’application de production pour le staging.

- **Production** (projet Supabase `dofight-db`, `kxjwnauxlysevrqeozfv`) : application Discord « Dofight » ; URL de redirection Supabase `https://kxjwnauxlysevrqeozfv.supabase.co/auth/v1/callback`.
- **Staging** (projet Supabase `dofight-staging`, `wcdldapphstxvqbctgni`) : application Discord de test distincte (par exemple « Dofight Staging ») ; URL de redirection Supabase `https://wcdldapphstxvqbctgni.supabase.co/auth/v1/callback`. Le Client ID et le Client Secret ne se mettent que dans le tableau de bord Supabase du staging, jamais dans le dépôt ni dans une variable publique.

1. Créer l’application sur <https://discord.com/developers/applications>.
2. Dans **OAuth2**, copier le **Client ID** et générer le **Client Secret**.
3. Ajouter l’URL de redirection Supabase de l’environnement (ci-dessus).

## Configuration Google (une fois par environnement)

Chaque environnement (production et préproduction) utilise sa propre application Google Cloud / projet OAuth distinct : ne jamais réutiliser le client de production pour le staging.

1. Créer un projet sur <https://console.cloud.google.com/> puis, dans **API et services → Écran de consentement OAuth**, configurer le type d’application et les informations demandées. Ajouter le domaine du site comme domaine autorisé.
2. Dans **API et services → Identifiants**, créer un **ID client OAuth 2.0** de type « Application Web ».
3. Ajouter l’URI de redirection autorisée correspondant à l’environnement :
   - Production : `https://kxjwnauxlysevrqeozfv.supabase.co/auth/v1/callback`
   - Staging : `https://wcdldapphstxvqbctgni.supabase.co/auth/v1/callback`
4. Copier le **Client ID** et le **Client Secret** dans Supabase (**Authentication → Providers → Google**), puis enregistrer. Les secrets ne vont jamais dans le dépôt ni dans une variable publique.

## Configuration Supabase (une fois par environnement)

- **Production** (`kxjwnauxlysevrqeozfv`) :
  - Site URL : `https://dofight.vercel.app`
  - Redirect URLs : `https://dofight.vercel.app/auth/callback` et `http://localhost:5173/auth/callback`.
- **Staging** (`wcdldapphstxvqbctgni`, configuré le 20 décembre 2026) :
  - Site URL : `https://dofight-git-staging-yatomis-projects.vercel.app`
  - Redirect URLs : `https://dofight-git-staging-yatomis-projects.vercel.app/auth/callback` et `http://localhost:5173/auth/callback` (le développement local pointe vers le staging).
  - Provider Discord activé. Les identifiants clients des deux environnements sont distincts.

Dans les deux environnements :

1. **Authentication → Providers → Discord et Google** : activer chaque provider, renseigner le Client ID et le Client Secret, puis enregistrer.
2. **Authentication → URL Configuration** : ces URL exactes suffisent, car le chemin de retour `next` passe par le cookie court et non par `redirect_to` ; le flux PKCE et la validation `safeNextPath` sont gérés par l’application.
3. **Authentication → Sign In / Providers** : désactiver le provider e-mail pour n’autoriser que Discord et Google. Le code n’utilise ni mot de passe ni OTP e-mail.
4. Aucun SMTP personnalisé n’est nécessaire : Dofight n’envoie pas d’e-mails liés aux comptes.
5. Sur le staging uniquement, vérifier connexion, pseudo, publication et suppression selon D1.

### Diagnostic du 21 décembre 2026

Le refus de redirection du 21 décembre a été résolu. La connexion et la reconnexion ont abouti sur le staging avec un profil et un combat publié. En cas de récidive, vérifier que le client de test dans Supabase correspond à l’application sélectionnée dans Discord. Dans OAuth2 → Redirects, enregistrer exactement `https://wcdldapphstxvqbctgni.supabase.co/auth/v1/callback` sans barre finale. Le retour vers Vercel se règle dans Supabase.

Ouvrir une nouvelle connexion depuis la préproduction protégée, autoriser Discord puis vérifier le retour Supabase → Vercel → page demandée, la persistance après rechargement et la déconnexion. En cas de refus persistant, comparer le client dans la requête et dans le portail. Ne jamais copier le lien OAuth complet, les codes ou les cookies dans un ticket.

## Administrateur

En production, le compte Discord du propriétaire (profil `Yatomi6`) est l’unique membre de `public.admin_users`. L’ancien compte e-mail et ses deux combats ont été supprimés. Pour ajouter ou retirer un administrateur, utiliser l’onglet « Administrateurs » de `/administration` (ou `public.admin_users` en SQL). En préproduction, l’administrateur est le compte fictif `[TEST] Administrateur` créé par `supabase/seeds/staging.sql`. La récupération d’accès et le relais de confiance sont décrits dans `docs/ACCES.md`.

## Vérification locale

Les tests Playwright simulent les providers Discord et Google (`/auth/v1/authorize` et `/auth/v1/token?grant_type=pkce`) dans `tests/e2e/mock-supabase.ts` : aucun secret Discord ou Google n’est requis pour `npm test`.
