# E-mails et authentification (SMTP)

Le site gère maintenant côté code : inscription avec acceptation des CGU, confirmation d'adresse, mot de passe oublié, nouveau mot de passe, changement d'adresse e-mail, changement de mot de passe et suppression de compte. **Supabase Auth n'envoie ces e-mails que si un SMTP personnalisé est configuré.** Sans cela, seuls les membres de l'équipe Supabase peuvent recevoir les e-mails (l'expéditeur intégré est limité aux tests).

## Fournisseur choisi : Brevo (gratuit, 300 e-mails par jour)

Brevo est gratuit sans limite de durée et propose 300 envois par jour, suffisant pour une communauté naissante. Il faut une adresse d'expédition vérifiée et, pour une bonne délivrabilité, un domaine avec les enregistrements SPF/DKIM.

1. Créer un compte Brevo : <https://onboarding.brevo.com/account/register>
2. Dans Brevo : **Senders, Domains & Dedicated IPs** → ajouter et vérifier le domaine d'envoi (ex. `dofight.vercel.app` ne peut pas porter de DNS : utiliser un domaine possédé, ex. `mail.dofight.fr`), puis créer l'expéditeur `no-reply@mail.dofight.fr`. À défaut, vérifier une adresse d'expéditeur existante.
3. Dans Brevo : **Settings → SMTP & API → onglet SMTP** → générer une **clé SMTP** (pas une clé API) et noter le **login SMTP** (il se termine par `smtp-brevo.com`).
4. Dans Supabase : **Authentication → Emails → SMTP Settings** (ou **Project Settings → Authentication → SMTP Settings** selon l'interface) :
   - Enable custom SMTP : activé
   - Host : `smtp-relay.brevo.com`
   - Port : `587` (STARTTLS) ou `465` (SSL/TLS)
   - Username : le login SMTP Brevo
   - Password : la clé SMTP Brevo
   - Sender email : l'adresse expéditrice vérifiée
   - Sender name : `Dofight`
   - Minimum interval per user : laisser 60 secondes
5. Dans Supabase : **Authentication → URL Configuration** :
   - Site URL : `https://dofight.vercel.app`
   - Redirect URLs : `https://dofight.vercel.app/auth/callback`, `https://dofight.vercel.app/auth/callback?next=/nouveau-mot-de-passe`, `https://dofight.vercel.app/auth/callback?next=/compte`, `http://localhost:5173/auth/callback` (développement).
   - Si Supabase demande une correspondance exacte, ajouter aussi `https://dofight.vercel.app/auth/callback**` uniquement si votre version le permet ; sinon déclarer les deux URL avec `?next=...` ci-dessus.
6. Dans Supabase : **Authentication → Emails → Templates** : vérifier que les modèles *Confirm signup*, *Reset password*, *Change email address* utilisent bien `{{ .ConfirmationURL }}`. Les liens arrivent sur `/auth/callback`, qui échange le code et redirige vers `/nouveau-mot-de-passe` ou `/compte`.
7. Dans Supabase : **Authentication → Rate Limits** : garder les limites par défaut ou les ajuster ; vérifier que « Secure email change » est activé pour demander la confirmation de l'ancienne et de la nouvelle adresse lors d'un changement d'e-mail.
8. Tester : créer un compte avec une adresse réelle, se déconnecter, demander « Mot de passe oublié », changer d'e-mail depuis « Mon compte ».

## Alternative : Resend (gratuit 3 000 e-mails/mois, 100/jour)

- Compte : <https://resend.com>
- Domaine à vérifier (SPF/DKIM) obligatoire pour envoyer vers n'importe quel destinataire.
- SMTP : host `smtp.resend.com`, port `465` (SSL) ou `587`, username `resend`, password = clé API Resend (préfixe `re_`).
- Même configuration Supabase que ci-dessus.

## Configuration par API (si vous préférez un script)

Avec un jeton personnel Supabase (`https://supabase.com/dashboard/account/tokens`) :

```bash
export SUPABASE_ACCESS_TOKEN="..."
export PROJECT_REF="kxjwnauxlysevrqeozfv"
curl -X PATCH "https://api.supabase.com/v1/projects/$PROJECT_REF/config/auth" \
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "external_email_enabled": true,
    "mailer_autoconfirm": false,
    "mailer_secure_email_change_enabled": true,
    "smtp_admin_email": "no-reply@VOTRE-DOMAINE",
    "smtp_host": "smtp-relay.brevo.com",
    "smtp_port": "587",
    "smtp_user": "VOTRE-LOGIN-SMTP",
    "smtp_pass": "VOTRE-CLE-SMTP",
    "smtp_sender_name": "Dofight"
  }'
```

Ne jamais committer ces secrets. Le statut actuel est indiqué dans `TODO.md` : la configuration SMTP dans Supabase reste à faire par le propriétaire du projet (aucun jeton Supabase n'est disponible dans l'environnement de développement).
