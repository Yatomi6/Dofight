# Authentification Discord

Dofight utilise uniquement Discord (OAuth 2.0 via Supabase Auth) pour créer les comptes et se connecter. Il n’y a ni inscription par e-mail, ni mot de passe Dofight, ni e-mail transactionnel (SMTP) à configurer. Les visiteurs consultent tout le contenu public sans compte ; publier, modifier, signaler, favoriser, suivre un auteur, enregistrer un filtre, proposer un conseil ou une ressource et supprimer son compte exigent une session Discord.

## Fonctionnement dans l’application

- `/connexion` : case d’acceptation des CGU et bouton « Continuer avec Discord » (action POST `?/discord`). Le serveur enregistre le chemin de retour `next` dans un cookie court (`dofight_oauth_next`, `HttpOnly`, `SameSite=Lax`, 10 minutes, chemin `/auth/callback`), puis appelle `signInWithOAuth({ provider: 'discord', options: { redirectTo: `${origin}/auth/callback` } })` avec le flux PKCE de `@supabase/ssr` (vérificateur dans un cookie `HttpOnly`).
- Supabase redirige vers Discord puis revient sur `/auth/callback` (URL exacte, sans paramètre dans `redirect_to`).
- `/auth/callback` lit et supprime le cookie de retour, échange uniquement le code OAuth (`exchangeCodeForSession`) et redirige vers `next` (chemin interne validé par `safeNextPath`, défaut `/compte`) ou vers `/connexion?erreur=discord`.
- `/compte` : le pseudo est prérempli avec le nom Discord s’il n’y a pas encore de profil ; l’utilisateur enregistre son pseudo unique. Aucune adresse e-mail n’est affichée ni utilisée. La suppression du compte demande seulement la confirmation `SUPPRIMER` et ne supprime pas le compte Discord.
- `/compte` et `admin_list_users()` n’exposent pas l’adresse e-mail.
- **Avatar Discord** : Supabase Auth place l’avatar du compte dans `raw_user_meta_data` (`avatar_url`, avec repli `picture`). La colonne publique `profiles.avatar_url` est remplie et resynchronisée automatiquement par les triggers `fill_profile_avatar` (avant insertion/mise à jour du profil) et `sync_profile_avatar_from_auth` (quand Discord modifie les métadonnées du compte). Seules les URL `https://cdn.discordapp.com/...` valides sont conservées ; l’application affiche cette photo à côté du pseudo de l’auteur partout où il apparaît (repli sur les initiales si l’image échoue), et la CSP autorise `https://cdn.discordapp.com` dans `img-src`. L’avatar est public lorsque le profil l’est (au moins un combat publié), comme le pseudo, la bio et les liens.
- Les routes `/mot-de-passe-oublie` et `/nouveau-mot-de-passe` ont été supprimées.

Le provider Discord de Supabase demande par défaut les scopes `identify` et `email` : Supabase Auth peut donc recevoir l’adresse e-mail associée au compte Discord pour l’authentification. Dofight ne l’affiche pas et ne l’utilise pas dans ses fonctionnalités.

## Configuration Discord (une fois)

1. Créer une application sur <https://discord.com/developers/applications> (nom Dofight).
2. Dans **OAuth2**, copier le **Client ID** et générer le **Client Secret**.
3. Ajouter l’URL de redirection Supabase : `https://kxjwnauxlysevrqeozfv.supabase.co/auth/v1/callback` (adapter si le domaine du projet Supabase diffère).

## Configuration Supabase (une fois)

1. **Authentication → Providers → Discord** : activer le provider, renseigner le Client ID et le Client Secret, puis enregistrer.
2. **Authentication → URL Configuration** :
   - Site URL : `https://dofight.vercel.app`
   - Redirect URLs : `https://dofight.vercel.app/auth/callback` et `http://localhost:5173/auth/callback` pour le développement. Ces deux URL exactes suffisent : le chemin de retour `next` passe par le cookie court et non par `redirect_to`.
3. **Authentication → Sign In / Providers** : désactiver le provider e-mail pour n’autoriser que Discord. Le code n’utilise plus ni mot de passe ni OTP e-mail.
4. Aucun SMTP personnalisé n’est nécessaire : Dofight n’envoie pas d’e-mails liés aux comptes.
5. Vérifier le parcours réel avec un compte Discord de test : connexion → pseudo → publication → suppression de compte.

## Administrateur

Le compte Discord `4a1735ee-ae85-477e-8394-3c6ae8a9c3f8` (profil `Yatomi6`) est l’unique membre de `public.admin_users`. L’ancien compte e-mail et ses deux combats ont été supprimés. Pour ajouter ou retirer un administrateur, utiliser l’onglet « Administrateurs » de `/administration` (ou `public.admin_users` en SQL).

## Vérification locale

Les tests Playwright simulent le provider Discord (`/auth/v1/authorize` et `/auth/v1/token?grant_type=pkce`) dans `tests/e2e/mock-supabase.ts` : aucun secret Discord n’est requis pour `npm test`.
