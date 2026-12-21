# Accès, récupération et continuité

Étape A2 de la [feuille de route](../roadmap.md). Ce document est public : il ne contient aucun secret, aucune adresse e-mail, aucun identifiant interne de compte ni code de secours. Les valeurs sensibles restent dans le gestionnaire de mots de passe du propriétaire et sur un support hors ligne.

## Recensement des accès

Recensement préparé le 21 décembre 2026. La colonne « Double authentification » doit être confirmée par le propriétaire dans chaque service : elle n’est pas vérifiable depuis le dépôt.

| Service                    | Compte ou espace                                                                                      | Usage et droits                                                                        | Double authentification         | Codes de secours                                             |
| -------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------- | ------------------------------------------------------------ |
| GitHub                     | Compte propriétaire `Yatomi6`, dépôt public `Yatomi6/Dofight`                                         | Code, CI, règles de branche, Dependabot, workflows (dont sauvegardes et supervision)   | À confirmer par le propriétaire | Gestionnaire de mots de passe + copie hors ligne, hors dépôt |
| Vercel                     | Compte propriétaire, projet `dofight` (Production et préversion `staging`)                            | Déploiements, variables d’environnement, alias, journaux ; CLI authentifiée localement | À confirmer par le propriétaire | Gestionnaire de mots de passe + copie hors ligne, hors dépôt |
| Supabase — production      | Projet `dofight-db` (`kxjwnauxlysevrqeozfv`)                                                          | Base, Auth, Storage, SQL, sauvegardes de la plateforme                                 | À confirmer par le propriétaire | Gestionnaire de mots de passe + copie hors ligne, hors dépôt |
| Supabase — préproduction   | Projet `dofight-staging` (`wcdldapphstxvqbctgni`)                                                     | Base et Auth fictifs, sans donnée réelle                                               | À confirmer par le propriétaire | Gestionnaire de mots de passe + copie hors ligne, hors dépôt |
| Discord — compte principal | Compte du propriétaire (profil public `Yatomi6`), unique membre de `public.admin_users` en production | Connexion OAuth et administration de Dofight                                           | À confirmer par le propriétaire | Codes de secours Discord hors dépôt ; voir ci-dessous        |
| Discord — applications     | Application de production « Dofight » ; client de test distinct, redirection à corriger (A1.4)        | Client ID et Client Secret OAuth (stockés uniquement dans Supabase Auth)               | À confirmer par le propriétaire | Portail développeur Discord : accès au compte principal      |
| Google / AdSense           | Compte éditeur AdSense (identifiant `ADSENSE_CLIENT` configuré, diffusion désactivée)                 | Vérification du site, CMP, éventuelle activation publicitaire                          | À confirmer par le propriétaire | Gestionnaire de mots de passe + copie hors ligne, hors dépôt |
| Ko-fi                      | Page de soutien `https://ko-fi.com/dofight`                                                           | Lien par défaut de `/soutenir` ; aucun paiement effectué depuis le site                | À confirmer par le propriétaire | Gestionnaire de mots de passe + copie hors ligne, hors dépôt |
| Messagerie et domaine      | Adresse publique de contact (`LEGAL_CONTACT`) et domaine éventuel                                     | Réception des demandes légales et de signalement                                       | À confirmer par le propriétaire | Gestionnaire de mots de passe + copie hors ligne, hors dépôt |

Checklist du propriétaire, à conserver privée :

- [ ] Activer la double authentification sur chaque service qui la propose (GitHub, Vercel, Supabase, Discord, Google, Ko-fi, messagerie).
- [ ] Générer les codes de secours de chaque service et vérifier qu’au moins un code fonctionne.
- [ ] Stocker les mots de passe, codes de secours et clés dans un gestionnaire de mots de passe, avec une copie chiffrée hors ligne.
- [ ] Conserver la clé privée age hors dépôt et hors plateformes. Les identifiants éphémères du serveur S3 local ne doivent pas être déposés dans GitHub.
- [ ] Désigner un relais de confiance (nom et coordonnées gardés privés, hors dépôt) et s’accorder sur la procédure ci-dessous.

## Relais de confiance et récupération du compte Discord principal

Dofight n’accepte que Discord OAuth : perdre l’accès au compte Discord principal empêche d’ouvrir une session d’administration, même avec un autre compte. Deux protections sont prévues : la récupération du compte Discord par les moyens du propriétaire (mots de passe, 2FA, codes de secours, support Discord) et un relais de confiance capable d’ajouter temporairement un autre compte à `public.admin_users`.

### Procédure de récupération

1. **Vérifier la demande** en privé auprès du propriétaire (canal convenu à l’avance). Si le compte Discord est compromis, agir d’abord pour retirer l’accès administrateur compromis.
2. **Ouvrir une session Discord de secours** avec le compte du relais de confiance ou un second compte du propriétaire, puis enregistrer un profil dans « Mon compte » (un profil est nécessaire pour figurer dans `admin_users`).
3. **Promouvoir temporairement le compte de secours** :
   - de préférence depuis `/administration` → onglet « Administrateurs », avec une session administrateur encore valide (autre appareil ou relais déjà administrateur) : l’ajout est inscrit au Journal ;
   - à défaut, depuis l’éditeur SQL Supabase du projet concerné (accès propriétaire) : `insert into public.admin_users (id) select id from public.profiles where display_name = '<pseudo du compte de secours>' on conflict do nothing;`, puis vérifier que le profil est unique et noter l’intervention manuelle dans le compte rendu d’incident. **Limite observée** : une requête SQL directe n’a pas d’identité `auth.uid()` administrateur, donc le trigger `log_admin_change` n’écrit pas d’entrée ; privilégier l’interface d’administration dès qu’une session admin existe.
4. **Vérifier l’accès** : le compte de secours ouvre `/administration` et voit l’onglet « Journal ».
5. **Rétablir l’accès habituel** : récupérer le compte Discord principal (codes de secours, support Discord) ou créer un compte Discord de remplacement approuvé, puis l’ajouter comme administrateur si nécessaire.
6. **Retirer le privilège temporaire** dans `/administration` → « Administrateurs » (ou en SQL si aucune session admin ne fonctionne), vérifier la ligne `DELETE` dans le Journal et contrôler qu’il ne reste que les administrateurs voulus.
7. **Si compromission suspectée** : révoquer les sessions Discord, régénérer les secrets OAuth/Supabase/Vercel concernés, examiner le Journal et les journaux Vercel/Supabase, informer les joueurs si des contenus ont été modifiés.

Le relais de confiance ne conserve pas de mot de passe partagé. Il agit avec son propre compte Discord, sur demande vérifiée, et les privilèges sont retirés après l’intervention.

### Exercice du 21 décembre 2026 sur la préproduction

Exercice réalisé sur le projet Supabase de staging `wcdldapphstxvqbctgni`, avec les comptes fictifs du seed (aucun compte réel touché, production non touchée) :

- avant l’exercice : 1 seule administratrice fictive `[TEST] Administrateur` ;
- promotion du compte fictif `[TEST] Auteur Un` par une session `authenticated` de l’administratrice (insertion dans `public.admin_users`, commit) : 2 administrateurs ;
- contrôle : `public.is_admin()` renvoie `true` pour `[TEST] Auteur Un` ;
- Journal : une entrée `INSERT` de `admin_users` par l’administratrice fictive ;
- retrait du privilège par la même session : le Journal contient l’entrée `DELETE` correspondante et `public.admin_users` ne contient plus qu’un seul compte.

Constats : la promotion et le retrait via une session administrateur sont bien journalisés. En revanche, une modification SQL directe sans session authentifiée n’apparaît pas au Journal (comportement normal de `log_admin_change`), d’où la règle ci-dessus. Restent à faire par le propriétaire : désignation nominative du relais de confiance, activation de la 2FA et stockage des codes de secours.

## Protection de la branche `main` et livraison contrôlée

Le dépôt contient le ruleset prêt à appliquer `.github/rulesets/main-branch.json` et le script `scripts/exploitation/protect-main.sh` :

- suppression de `main` interdite et réécritures forcées (force push) interdites ;
- fusion uniquement par pull request (0 approbation requise pour un projet solo, fils de discussion à résoudre) ;
- contrôles `check` et `database` du workflow CI obligatoires et branche à jour avant fusion ;
- historique linéaire obligatoire ; les administrateurs sont soumis au ruleset (aucun contournement configuré).

Application par le propriétaire, une seule fois (GitHub CLI authentifié avec un compte administrateur) :

```bash
gh auth login
bash scripts/exploitation/protect-main.sh
```

Le script crée ou met à jour le ruleset nommé « Protéger main », puis liste les rulesets actifs. Vérifier ensuite dans **Settings → Rules** que les contrôles requis sont bien `check` et `database` (sinon sélectionner les jobs affichés par GitHub).

État au 21 décembre 2026 : ruleset appliqué (id `30081390`, enforcement `active`, contextes `check` et `database` confirmés). Test sur la pull request #16 : un test unitaire volontairement en échec a rendu le job `check` rouge, `database` est resté vert et l’état de fusion GitHub était `BLOCKED` ; la pull request a été fermée sans fusion et `main` n’a pas changé. `AGENTS.md` a été mis à jour pour imposer le parcours branche + pull request + contrôles verts.

Vérification à faire dès l’activation, sur une branche de travail sans toucher `main` :

1. pousser une branche avec un changement volontairement en échec (par exemple une erreur de format ou un test cassé) et ouvrir une pull request ;
2. vérifier que la fusion reste bloquée tant que `check` ou `database` est rouge, et qu’un push direct sur `main` est refusé ;
3. corriger, relire la préversion Vercel de la pull request, fusionner le commit validé uniquement (squash ou rebase), puis vérifier que le déploiement de production correspond à ce commit et qu’aucun autre commit n’a été promu ;
4. consigner la date, la branche, le résultat et l’identifiant du déploiement stable précédent dans `docs/EXPLOITATION.md`.

Une fois la protection active et testée, adapter la règle de livraison d’`AGENTS.md` : remplacer la poussée directe sur `main` par une branche de travail, une pull request et une fusion après contrôles verts.

## Continuité

- Les sauvegardes chiffrées et la restauration sont décrites dans [Sauvegardes et restauration](SAUVEGARDES.md).
- Les modes de maintenance, le gel des écritures et le retour arrière sont décrits dans [Exploitation](EXPLOITATION.md).
- Les actions d’administration sont journalisées 12 mois dans `admin_audit_log` ; consulter le Journal avant et après toute récupération d’accès.
