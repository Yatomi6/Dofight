# Sauvegardes et restauration

**[Phase B en préproduction](FIABILITE.md)** · Pour les objets privés, installer aussi la CLI Supabase authentifiée sur le poste, hors dépôt. Le script poste transmet la référence du projet. Seule la commande S3 reçoit la session privilégiée éphémère du processus. Cette clé opérateur est privilégiée et ne doit jamais être intégrée à l’application.

Étape A3 de la [feuille de route](../roadmap.md). Objectifs à mesurer à chaque exercice : moins de 4 h d’indisponibilité (RTO) et 24 h de perte maximale (RPO). Les archives sont chiffrées sur le poste avant stockage. Le résumé technique reste en clair dans le répertoire privé. Aucun secret n’est présent dans le dépôt.

## Mode actif — copie sur le poste sans abonnement

Le poste conserve une copie indépendante de Supabase et Vercel. Il ne faut ni carte bancaire ni serveur public. Le compte utilisateur doit pouvoir ouvrir sa session, accéder au réseau et renouveler si nécessaire sa connexion Vercel. L’objectif de 24 h dépend de la disponibilité du poste. Le disque et la clé locale peuvent être perdus ensemble. Conserver une copie protégée de la clé et des archives sur un autre support hors ligne.

- Le minuteur utilisateur lance `dofight-backup.service` chaque jour vers 18 h 15 (Europe/Paris, décalage aléatoire de trois minutes). Une échéance manquée est rattrapée au prochain démarrage du minuteur. Aucun réveil de la machine. En cas d’échec, une notification de bureau est tentée. Pas d’alerte sur machine éteinte.
- Les unités se trouvent dans `~/.config/systemd/user/`. La copie relue des scripts et des outils se trouve dans `~/.local/share/dofight-backup/`. Les mises à jour du dépôt ne modifient pas automatiquement cette installation. Le service utilise uniquement la clé publique age, le lien du projet Vercel, la session du propriétaire et les outils installés sur le poste.
- `poste.sh --production` vérifie la destination PostgreSQL et demande une session en lecture seule. La lecture S3 utilise la clé anonyme du projet et la politique de lecture publique des captures. Si le bucket devient privé, remplacer cet accès par une identité limitée en lecture avant de modifier les politiques. Les incohérences entre inventaire et fichiers arrêtent la copie.
- [rclone serve s3](https://rclone.org/commands/rclone_serve_s3/) écoute sur la boucle locale avec une authentification éphémère. Le script contrôle le refus d’accès anonyme puis ferme le serveur à la sortie. Les objets persistent dans `store/dofight/production/`. Aucun identifiant local à envoyer à GitHub. Le démarrage est refusé sous 3 Gio libres. Contrôler aussi le volume des archives et l’espace temporaire nécessaire.
- La destination GitHub distante décrite plus bas est une option séparée. Le job est conditionné à la variable `BACKUP_CLOUD_ENABLED=true`. La laisser absente tant qu’un stockage indépendant distant et ses accès dédiés ne sont pas validés. Le secret de base déjà enregistré dans GitHub n’est pas utilisé par le poste. Revoir son utilité avec le propriétaire avant tout retrait.

### Contrôles sur le poste

```bash
systemctl --user list-timers dofight-backup.timer
systemctl --user show dofight-backup.service -p Result -p ExecMainStatus -p ExecMainStartTimestamp
cd "$HOME/.local/share/dofight-backup"
export PATH="$PWD/tools/node_modules/.bin:$PWD/aws:$PWD/bin:$HOME/go/bin:/usr/bin"
BACKUP_LOCAL_DIR="$PWD/store/dofight/production" bash verify.sh
df -h store
```

Vérifier ensemble l’heure de démarrage et le dernier résumé. En cas d’échec, rétablir l’espace, le réseau ou la session Vercel et relancer par `systemctl --user start dofight-backup.service`. Une nouvelle copie le même jour remplace la copie quotidienne du jour. Suspendre avec `systemctl --user disable --now dofight-backup.timer` et réactiver avec `systemctl --user enable --now dofight-backup.timer`. Ne pas supprimer la dernière copie valide.

### Réinstallation ou changement de poste

1. Créer le répertoire privé ci-dessus et `store/dofight` avec permissions 700. Depuis une révision relue, copier les scripts `scripts/backup/*.sh` à sa racine, la liaison Vercel dans `.vercel/project.json` et les unités de `scripts/backup/systemd/` dans le répertoire systemd utilisateur.
2. Prévoir dans ce répertoire les exécutables `bin/rclone`, `aws/aws` (distribution AWS CLI v2 complète), `tools/node_modules/.bin/node` (24) et `tools/node_modules/.bin/vercel`. Prévoir aussi age dans le PATH du script, PostgreSQL client et serveur, Python 3, OpenSSL, jq, curl, tar, flock et notify-send. Vérifier la connexion Vercel avec le compte propriétaire.
3. Placer uniquement la clé publique age dans `recipient`. Vérifier sa correspondance avec la clé de restauration hors dépôt avant toute première copie. Ne pas régénérer une clé déjà utilisée.
4. Exécuter `bash poste.sh --exercice <répertoire-de-copie-fictive>` avec une sauvegarde locale de staging comportant `daily/AAAA-MM-JJ/`. Contrôler la restauration, puis recharger systemd avec `systemctl --user daemon-reload` et activer le minuteur. Conserver les preuves d’exécution et recommencer le mois suivant.

## Ce que Supabase couvre selon le plan

Sources consultées le 21 décembre 2026 : [Database Backups](https://supabase.com/docs/guides/platform/backups), [FAQ sauvegardes du plan Free](https://supabase.com/kb/faqs/platform/free-plan-backups), [Gestion de l’usage PITR](https://supabase.com/docs/guides/platform/manage-your-usage/point-in-time-recovery).

| Plan Supabase | Sauvegardes automatiques | Rétention quotidienne | Restauration à un instant donné (PITR) | Coût indicatif                                                                                                                                                  |
| ------------- | ------------------------ | --------------------- | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Free          | Aucune                   | —                     | Non disponible                         | 0 $ ; export manuel par CLI ou `pg_dump`                                                                                                                        |
| Pro           | Quotidiennes             | 7 jours               | Add-on payant : 7, 14 ou 28 jours      | 25 $/mois par organisation ; PITR 7 jours à 0,137 $/h (environ 100 $/mois), 14 jours à 0,274 $/h (environ 200 $/mois), 28 jours à 0,55 $/h (environ 400 $/mois) |
| Team          | Quotidiennes             | 14 jours              | Add-on payant                          | Tarif du plan Team + PITR                                                                                                                                       |
| Enterprise    | Quotidiennes             | Jusqu’à 30 jours      | Add-on payant                          | Sur devis                                                                                                                                                       |

Précisions utiles :

- Le plan **Free n’a aucune sauvegarde automatique ni PITR** : la seule copie est celle produite par nos scripts. Le projet de staging `wcdldapphstxvqbctgni` est sur le plan Free.
- Le **PITR** est facturé à l’heure (toute heure entamée est due), n’est pas couvert par le plafond de dépenses Supabase, et remplace les sauvegardes quotidiennes lorsqu’il est activé. Sa granularité est de quelques secondes pour viser un RPO d’au plus deux minutes ; le dernier point de restauration peut reculer si la base n’a eu aucune activité. La restauration rend le projet inaccessible pendant l’opération, dont la durée augmente avec la taille de la base.
- La suppression d’un projet Supabase supprime définitivement ses données **et ses sauvegardes**.
- Les sauvegardes Supabase quotidiennes ne contiennent pas les mots de passe des rôles personnalisés.
- Le 21 décembre 2026, la ressource de production Vercel `dofight-db` indique **Supabase Free Plan**. La commande de gestion Supabase `backups list` retourne une liste nulle, PITR désactivé et WAL-G actif. Ne pas compter sur une restauration fournisseur disponible.

### Couverture par type de donnée

| Élément                                                                                                                | Couvert par `pg_dump` (nos scripts)                                                             | Couvert par Supabase (plans payants)                                        | Hors sauvegarde base : à gérer séparément                                                                                                                                                                                                                                            |
| ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Tables `public`, données, relations, index, triggers, RLS, politiques, privilèges                                      | Oui (dump complet, schémas `public`, `auth`, `storage`, `supabase_migrations`)                  | Oui                                                                         | —                                                                                                                                                                                                                                                                                    |
| Comptes et sessions `auth` (schéma `auth`)                                                                             | Oui : tables `auth.users`, `auth.identities`, `auth.sessions`, etc.                             | Oui                                                                         | Configuration du projet Auth : Site URL, URL de redirection, Client ID et Client Secret Discord, clés JWT, réglages des providers. À conserver dans le gestionnaire de mots de passe du propriétaire. Les sessions peuvent être invalidées après restauration : reconnexion Discord. |
| Extensions (`pgcrypto`, `uuid-ossp`, `pg_stat_statements`, `pg_cron`, `supabase_vault`)                                | Liste et définitions dans le dump ; les données `cron.job` et `vault.secrets` sont dans le dump | Oui sur la plateforme Supabase                                              | Binaires et configuration de la plateforme. La restauration locale dans un PostgreSQL standard écarte `pg_cron` et `supabase_vault` (voir plus bas).                                                                                                                                 |
| Règles Storage (bucket `fight-screenshots`, lignes `storage.objects`, politiques RLS, limites de taille et types MIME) | Oui (tables `storage.buckets` et `storage.objects`, politiques)                                 | Oui                                                                         | —                                                                                                                                                                                                                                                                                    |
| Objets binaires Storage (fichiers des captures)                                                                        | **Non** : `pg_dump` ne contient que les métadonnées                                             | **Non** : les sauvegardes Supabase n’incluent jamais les fichiers du bucket | Copie séparée par nos scripts (`storage.tar.age`), avec inventaire des chemins, tailles et empreintes SHA-256.                                                                                                                                                                       |

## Architecture de sauvegarde

Fichiers versionnés, sans aucun secret :

- `scripts/backup/lib.sh` : fonctions communes (destination locale de test ou S3-compatible, listage, suppression contrôlée).
- `scripts/backup/backup.sh` : sauvegarde quotidienne.
- `scripts/backup/verify.sh` : contrôle de la dernière sauvegarde quotidienne.
- `scripts/backup/restore-local.sh` : restauration dans un cluster PostgreSQL local jetable.
- `.github/workflows/backup.yml` : option distante sur activation explicite à 02:17 UTC et lancement manuel (`workflow_dispatch`).

Chaque sauvegarde quotidienne est déposée dans `daily/AAAA-MM-JJ/` (date UTC) :

| Fichier              | Contenu                                                                                                                                                                                      | Chiffrement                                               |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `database.dump.age`  | Dump PostgreSQL complet au format custom (`pg_dump`), schémas `public`, `auth`, `storage`, `supabase_migrations`, données et ACL                                                             | age (clé publique du propriétaire)                        |
| `storage.tar.age`    | Archive tar de tous les fichiers du bucket `fight-screenshots` copiés via l’API S3 de Supabase Storage                                                                                       | age                                                       |
| `roles.sql.age`      | Création idempotente des rôles PostgreSQL non système (sans mot de passe, pour une restauration locale jetable)                                                                              | age                                                       |
| `inventory.json.age` | Inventaire détaillé : chemins, tailles et empreintes SHA-256 de chaque fichier Storage, tailles et empreintes du dump et des rôles, compteurs de tables, contrôles de schéma et de fonctions | age                                                       |
| `summary.json`       | Résumé **public non sensible** : date, empreintes et tailles des fichiers chiffrés, nombres d’objets et de lignes, rétention. Aucun chemin Storage ni secret.                                | Non chiffré (contrôlable par `verify.sh` sans clé privée) |

Déroulement de `backup.sh` :

1. Dump complet de la base (`BACKUP_DATABASE_URL`).
2. Relevé des compteurs (comptes, profils, combats, donjons, objets Storage, soutien, notifications), des contrôles de schéma (tables, RLS, politiques, bucket, présence de `delete_own_account` et de la garde d’audit `dofight.account_deletion`) et de la liste `storage.objects` du bucket.
3. Copie des fichiers du bucket via S3 Supabase, comparaison avec `storage.objects` (chemins et tailles) : toute incohérence fait échouer la sauvegarde. Inventaire trié et empreintes SHA-256.
4. Chiffrement age de chaque fichier, suppression des fichiers en clair du répertoire temporaire, puis envoi des fichiers chiffrés et **du résumé en dernier** (un préfixe sans `summary.json` est considéré comme incomplet par `verify.sh`).
5. Le dimanche (UTC), copie des mêmes fichiers vers `weekly/AAAA-Sxx/`.
6. Rétention : **30 copies quotidiennes** et **14 copies hebdomadaires** (environ 3 mois ; une copie hebdomadaire est une sauvegarde complète, pas seulement le catalogue). Les préfixes datés les plus anciens sont supprimés après un envoi réussi.
7. `backup.sh` ne journalise jamais d’URL, de clé ni de chemin d’objet ; seuls des compteurs, tailles et durées apparaissent dans les logs.

`verify.sh` échoue si la dernière sauvegarde quotidienne a plus de 26 h, si `summary.json` est absent ou incomplet, si un fichier requis manque, ou si sa taille ou son empreinte SHA-256 diffère. Le workflow enchaîne `backup` puis `verify` (même en cas d’échec de `backup`) ; tout échec de job déclenche la notification GitHub habituelle. Un webhook facultatif `BACKUP_ALERT_WEBHOOK_URL` (secret GitHub, https uniquement) permet aussi d’envoyer une alerte sans donnée sensible. Comme pour la supervision de disponibilité, GitHub désactive les workflows planifiés d’un dépôt public après 60 jours sans activité : vérifier périodiquement que le workflow s’exécute.

## Configuration propriétaire (une fois)

### 1. Clé age

Sur la machine du propriétaire, **hors du dépôt** (par exemple `~/dofight-backup-identity.txt`) :

```bash
age-keygen -o ~/dofight-backup-identity.txt
chmod 600 ~/dofight-backup-identity.txt
age-keygen -y ~/dofight-backup-identity.txt   # affiche la clé publique age1… à copier dans BACKUP_AGE_RECIPIENT
```

- Conserver la clé **privée** dans un gestionnaire de mots de passe et sur un support hors ligne. Ne jamais la mettre dans le dépôt, dans GitHub Secrets, dans Vercel ou dans le stockage de sauvegarde.
- Sans cette clé privée, les sauvegardes sont illisibles. En cas de rotation : générer une nouvelle paire, mettre à jour `BACKUP_AGE_RECIPIENT`, conserver l’ancienne clé privée jusqu’à l’expiration des sauvegardes qu’elle protège (3 mois maximum), puis la détruire.
- `restore-local.sh` exige que le fichier de clé privée ne soit lisible que par son propriétaire (permissions 600) et le lit dans `BACKUP_AGE_IDENTITY`.

### 2. Source Supabase (production)

Dans le tableau de bord Supabase du projet de production (`kxjwnauxlysevrqeozfv`), **Storage → S3 Configuration** : activer si besoin la connexion S3, relever l’Endpoint et la Region, puis créer une paire de clés S3. Ces clés donnent un accès complet au Storage côté serveur : ne jamais les exposer dans le navigateur ni dans le dépôt.

- Variables GitHub (non secrètes) : `SUPABASE_STORAGE_S3_ENDPOINT` = `https://kxjwnauxlysevrqeozfv.storage.supabase.co/storage/v1/s3`, `SUPABASE_STORAGE_S3_REGION` = `eu-west-3`, `SUPABASE_STORAGE_BUCKET` = `fight-screenshots`.
- Secrets GitHub : `SUPABASE_STORAGE_S3_ACCESS_KEY_ID`, `SUPABASE_STORAGE_S3_SECRET_ACCESS_KEY`.
- Secret GitHub : `BACKUP_DATABASE_URL` = URL PostgreSQL non poolée de production (`POSTGRES_URL_NON_POOLING` de Vercel Production). Recommandation : créer un rôle dédié en lecture seule disposant des droits de lecture nécessaires au dump (par exemple `dofight_backup` avec le rôle prédéfini `pg_read_all_data`) et utiliser sa chaîne de connexion, plutôt que le compte `postgres`. Aucune migration ni écriture n’est faite par la sauvegarde.

### 3. Destination indépendante

Choisir un stockage objet S3-compatible distinct de Supabase et de Vercel, avec un bucket privé dédié (par exemple Cloudflare R2, Backblaze B2 ou équivalent), et des clés limitées à ce bucket (lecture, écriture, listage, suppression pour la rétention). Aucun service n’a été créé dans ce lot.

- Variables GitHub (non secrètes) : `BACKUP_S3_URI` = `s3://<bucket>/<préfixe>` (par exemple `s3://dofight-backups/dofight`), `BACKUP_S3_ENDPOINT` (par exemple `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`), `BACKUP_S3_REGION` (`auto` pour R2, région du fournisseur sinon).
- Secrets GitHub : `BACKUP_S3_ACCESS_KEY_ID`, `BACKUP_S3_SECRET_ACCESS_KEY`.
- Variable GitHub : `BACKUP_AGE_RECIPIENT` = clé publique age (`age1…`).
- Secret GitHub facultatif : `BACKUP_ALERT_WEBHOOK_URL` (webhook https, par exemple Discord, sans mention).

Le workflow installe `age`, `jq`, AWS CLI et `postgresql-client-17` (dépôt PGDG) ; mettre à jour la version du client PostgreSQL si Supabase change de version majeure. Le dépôt étant public, les logs GitHub Actions sont publics : les scripts n’y écrivent aucun secret, aucune URL de connexion ni chemin d’objet.

### 4. Conservation et politique de suppression

Durées retenues : 30 jours pour les copies quotidiennes, 14 copies hebdomadaires (environ 3 mois). Les sauvegardes chiffrées peuvent contenir des données supprimées depuis la copie, pendant 30 jours au maximum pour les copies quotidiennes et 3 mois pour les copies hebdomadaires (le journal d’administration est déjà conservé 12 mois). La conservation résiduelle des sauvegardes et l’accès restreint (clé age et stockage dédié) ont été ajoutés dans `/confidentialite` et `docs/LEGAL.md` le 21 décembre 2026. Les suppressions restent à réappliquer lors d’une restauration de secours avant toute remise en service.

## Procédures

### Vérifier une sauvegarde

Le workflow « Sauvegardes » (onglet Actions) exécute `verify.sh` chaque jour. En local :

```bash
# Avec un stockage S3 (mêmes variables que backup.sh, sans la clé privée age) :
bash scripts/backup/verify.sh

# En mode test local :
BACKUP_LOCAL_DIR=/chemin/sauvegardes bash scripts/backup/verify.sh
```

### Restaurer un jeu fictif dans un environnement jetable

Prérequis : binaires serveur PostgreSQL (`initdb`, `pg_ctl`, `postgres`) et client (`psql`, `pg_restore`, `createdb`) dans le `PATH`, plus `age`, `jq`, `sha256sum`, `tar`. Sur Debian/Ubuntu avec le dépôt PGDG : `postgresql-17` (serveur) et `postgresql-client-17`.

```bash
# Restauration de la dernière sauvegarde quotidienne dans un cluster local jetable,
# supprimé automatiquement à la fin :
BACKUP_LOCAL_DIR=/chemin/sauvegardes BACKUP_AGE_IDENTITY=~/dofight-backup-identity.txt \
  bash scripts/backup/restore-local.sh

# Journée précise, ou conservation du cluster pour inspection :
BACKUP_LOCAL_DIR=/chemin/sauvegardes BACKUP_AGE_IDENTITY=~/dofight-backup-identity.txt \
  bash scripts/backup/restore-local.sh --date 2026-12-21 --keep
```

`restore-local.sh` vérifie le résumé et les empreintes des fichiers chiffrés, déchiffre avec la clé privée, contrôle l’empreinte du dump et celle de chaque fichier Storage restauré, crée les rôles non système, puis restaure la base dans un cluster PostgreSQL local sans écoute TCP. Les extensions propres à Supabase absentes d’un PostgreSQL standard (`pg_cron`, `supabase_vault`) et l’attribut Supabase `pg_attver` sont écartés de la restauration locale ; les schémas `public`, `auth`, `storage`, les rôles, les privilèges (`GRANT`), les politiques RLS, les triggers, les données et les fonctions sont restaurés. Le script compare ensuite les compteurs et les contrôles de schéma à l’inventaire (dont la présence de `delete_own_account` et de la garde d’audit), et vérifie les fichiers Storage extraits. Avec `--keep`, il affiche le chemin du cluster, le socket et la commande d’arrêt.

### Restaurer des données réelles (procédure de secours)

Une restauration de secours ne se fait jamais dans le projet de production actif ni dans un environnement relié à Vercel Production, aux notifications externes ou à des testeurs :

1. **Isoler** : créer un projet Supabase dédié (ou un cluster jetable pour un simple contrôle), vérifier la référence du projet avant toute écriture, désactiver providers et notifications externes, ne pas relier de domaine ni de déploiement public.
2. **Choisir la copie** : sauvegarde Supabase (si plan payant) ou notre sauvegarde chiffrée (`daily/` ou `weekly/`). Pour une sauvegarde Supabase, la restauration se lance depuis **Database → Backups** (ou l’API Management) et remplace l’état de la base ; elle n’inclut jamais les fichiers Storage.
3. **Restaurer la base** :
   - depuis notre sauvegarde, déchiffrer hors ligne : `age --decrypt -i ~/dofight-backup-identity.txt -o database.dump database.dump.age` ;
   - sur un projet Supabase vierge, activer les extensions utilisées (`pgcrypto`, `uuid-ossp`, `pg_stat_statements`, `pg_cron`, `supabase_vault`), puis restaurer avec `pg_restore --no-owner --exit-on-error --dbname="$RESTORE_DATABASE_URL" database.dump`. En cas d’erreur d’extension déjà présente, retirer uniquement les lignes `EXTENSION` correspondantes de la liste `pg_restore -l` ; ne pas utiliser la liste filtrée de `restore-local.sh` sur Supabase afin de conserver `cron` et `vault` ;
   - envoyer `notify pgrst, 'reload schema';` après restauration ;
   - restaurer aussi la configuration Auth (URL, provider Discord, secrets) depuis le gestionnaire de mots de passe, puis remettre les clés publiques dans l’environnement isolé.
4. **Restaurer les fichiers** : déchiffrer `storage.tar.age`, extraire l’archive, puis copier les objets vers le bucket `fight-screenshots` du projet isolé via l’API S3 Supabase (`aws s3 sync`). Vérifier la cohérence `storage.objects` / fichiers avec un nouvel inventaire.
5. **Contrôler** : comptes (`auth.users`), profils, rôles et privilèges, politiques RLS, relations, notifications, présence de `delete_own_account` et de la garde d’audit, connexion Discord de test, téléchargement d’une capture depuis une session déconnectée, pages publiques. Consigner les compteurs.
6. **Réappliquer les suppressions intervenues depuis la copie** : lister les suppressions de comptes, combats, conseils, signalements et suspensions effectuées entre l’heure de la copie et la restauration (journal d’administration conservé 12 mois, journaux Vercel/Supabase, demandes reçues), puis les rejouer dans l’environnement restauré avant toute remise en service. Consigner chaque écart dans le rapport daté. Ne jamais remettre en ligne un compte ou un contenu supprimé depuis la copie.
7. **Nettoyer** : supprimer les copies temporaires (répertoire de travail, dumps et archives en clair, cluster jetable), révoquer les accès temporaires et conserver le rapport daté hors dépôt (données sensibles dans un espace privé).
8. **Basculer** seulement après ces contrôles, en suivant la procédure de déploiement habituelle si l’environnement de production doit être remplacé.

### Exercice mensuel

Refaire chaque mois (et après tout changement de schéma, de bucket ou de fournisseur) :

1. exécuter une sauvegarde de test sur le staging ou le jeu fictif, vérifier `verify.sh`, puis restaurer avec `restore-local.sh` dans un cluster jetable ;
2. contrôler compteurs, politiques, fonctions et empreintes Storage, et lancer `supabase/seeds/staging.sql` sur la base restaurée pour vérifier son idempotence ;
3. chronométrer la reprise et noter le résultat (objectif : moins de 4 h d’indisponibilité restituée, moins de 24 h de perte maximale avec une sauvegarde quotidienne) ;
4. tester au moins un cas d’échec de `verify.sh` (fichier altéré ou résumé incomplet) ;
5. consigner la date, la révision, les compteurs, la durée, les écarts et les actions dans un rapport daté.

## Rapport daté du 21 décembre 2026 — exercice sur le staging

Environnement : projet Supabase de staging `wcdldapphstxvqbctgni` (plan Free, PostgreSQL 17.12, Paris), données fictives du seed `supabase/seeds/staging.sql`. La production n’a pas été touchée. Test exécuté sur la branche `staging`, depuis la racine du dépôt.

Outils : `age` 1.4.0 (binaire temporaire dans `/tmp`, non versionné ; clé de test temporaire dans `/tmp`, supprimée après l’exercice), `pg_dump`/`pg_restore`/`psql` 18.6, cluster PostgreSQL 18.6 jetable créé par `initdb`/`pg_ctl`. Le démon Docker n’était pas accessible au compte de test (`yatomi` n’est pas membre du groupe `docker`) : le cluster local a été utilisé à la place d’un conteneur, ce qui valide le dump et la restauration logique mais pas un conteneur Docker.

Résultats mesurés :

- **Sauvegarde locale (`backup.sh`)** : 8 s au total. Dump PostgreSQL complet : 661 754 octets en 7 s ; dump chiffré : 663 573 octets. Archive Storage test : 11 899 octets (2 fichiers fictifs, 66 octets). Quatre fichiers chiffrés + `summary.json` produits dans `daily/2026-12-21/`, copie hebdomadaire dans `weekly/2026-S52/`.
- **Inventaire** : (dé)chiffrement age valide ; entrée `inventory.json.age` lisible avec la clé de test ; 2 chemins Storage inventoriés avec tailles et empreintes ; `consistency_checked: false` en mode test local (l’objet été placé dans un répertoire source de test, pas via S3).
- **Vérification (`verify.sh`)** : succès (`4 fichier(s) vérifié(s), 2 objet(s) Storage`). Cas d’échec vérifiés, tous refusés avec code 1 et message explicite : destination vide, fichier altéré (taille), fichier absent, résumé incomplet (`complete: false`), sauvegarde de plus de 26 h. Rétention testée avec des gardes réduites à 2 : les préfixes les plus anciens (`daily/2026-11-01`, `weekly/2025-S01`) ont été supprimés, les deux plus récents conservés.
- **Restauration locale (`restore-local.sh`)** : **1 s** au total (déchiffrement et démarrage du cluster moins d’une seconde, restauration SQL 1 s), sans erreur SQL. Filtrage nécessaire et vérifié : extensions `pg_cron` et `supabase_vault` (absentes d’un PostgreSQL standard), attribut `pg_attver` des tables Supabase. Nettoyage automatique du cluster confirmé ; variante `--keep` utilisée pour le contrôle du seed.
- **Contrôles après restauration** : `auth.users` = 3, `auth.identities` = 0, `profiles` = 3, `fights` = 2, `encounters` = 2, `storage_objects` = 0, `support_entries` = 1, `user_notifications` = 0 ; 20 tables `public` dont 20 avec RLS, 63 politiques, 1 bucket, fonction `delete_own_account` présente avec la garde d’audit `dofight.account_deletion`. Rôles recréés (`anon`, `authenticated`, `service_role`, `supabase_admin`, etc.) et privilèges restaurés (exemple : 4 privilèges `authenticated` relevés sur `fights`, `profiles` et `admin_audit_log`).
- **Fichiers Storage restaurés** : 2 fichiers fictifs sur 2 attendus, tailles et empreintes conformes à l’inventaire déchiffré.
- **Seed** : `supabase/seeds/staging.sql` réappliqué avec succès sur la base restaurée ; compteurs inchangés (3 comptes, 3 profils, 2 combats, 2 donjons, 5 participants).
- **Nettoyage** : fichiers temporaires `/tmp` et cluster supprimés, clé de test supprimée ; rien n’a été commité ni déployé par l’exercice.

Limites du premier exercice, avant le contrôle complémentaire ci-dessous :

- **Aucun stockage S3 réel testé** : faute de compte de destination et de clés S3, le mode test local (`BACKUP_LOCAL_DIR`, `BACKUP_STORAGE_TEST_DIR`) a été utilisé ; l’envoi/listage/suppression S3-compatible et le webhook d’alerte restent à valider par le propriétaire lors de la première exécution du workflow.
- **Copie S3 du Storage Supabase non exercée** : le bucket `fight-screenshots` du staging contient 0 objet et aucune clé S3 Supabase n’est disponible ; la copie réelle des fichiers et le contrôle `storage.objects` ↔ fichiers restent à vérifier sur un bucket contenant au moins une capture.
- **Production non testée** (interdiction de la toucher dans cet exercice) : la durée réelle de sauvegarde et de restauration dépendra du volume de production ; le plan a été confirmé lors du contrôle complémentaire.
- **Différences plateforme** : la restauration locale dans PostgreSQL standard écarte `pg_cron`, `supabase_vault` et les jobs planifiés (dont la purge du journal d’audit) ; une restauration sur un vrai projet Supabase doit conserver ces extensions et reconfigurer Auth (provider Discord, URL) et les secrets.
- **Politique de suppression** : la mention de la conservation résiduelle dans les sauvegardes (30 jours / 3 mois) a été ajoutée dans `/confidentialite` et `docs/LEGAL.md` le 21 décembre 2026 (relecture juridique éventuelle par le propriétaire).

## Contrôle complémentaire du 21 décembre 2026

- Clé age existante en permissions 600 hors dépôt, destinataire identique à la variable GitHub. La copie de secours sur un autre support reste à confirmer.
- Préproduction uniquement — dépôt d’un PNG de 20 594 octets par S3 dans `fight-screenshots`, récupération et comparaison binaire, sauvegarde complète en 10 s avec `consistency_checked=true`, restauration PostgreSQL jetable et contrôle d’empreinte réussis. Objet temporaire supprimé, bucket revenu à zéro objet.
- Second passage sur le serveur S3 local du poste, y compris via systemd. Déchiffrement, restauration et empreinte du PNG validés. 21 tables publiques sous RLS et 65 politiques. Les essais sont isolés sous le préfixe `exercice`.
- Production — première sauvegarde opérationnelle en lecture seule, quatre fichiers chiffrés vérifiés, deux objets Storage concordants. Durée de sauvegarde 16 s. Aucune restauration de production ni écriture de test. Reste à observer la première échéance automatique et à mesurer la reprise complète après sinistre.
