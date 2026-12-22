# Modération et administration

Mise à jour : 22 décembre 2026 (phase C). Migrations `20261222000300_confiance_moderation.sql` et `20261222000400_confiance_corrections.sql` appliquées et auditées en préproduction (`wcdldapphstxvqbctgni`) ; **non appliquées en production**.

## Rôles de l’équipe

- **Administrateur** : membre de `public.admin_users`. Accès complet à `/administration` : publications, signalements, utilisateurs, demandes de retrait, catalogue, soutien, administrateurs, site et journal.
- **Modérateur** : membre de `public.moderator_users`, désigné par un administrateur depuis l’onglet « Administrateurs ». Le rôle inclut les administrateurs. Le rôle courant est calculé en base par `current_staff_role()` (compte banni, expiré ou en cours de suppression exclu), utilisée par `getStaffRole`. Un modérateur accède à `/administration` avec seulement les onglets **Publications**, **Signalements**, **Utilisateurs** et **Retraits** ; il peut masquer/publier un combat, retirer un contenu signalé, traiter les signalements et demandes de retrait, avertir, suspendre temporairement (1 à 365 jours) et lever une sanction. Le catalogue, le soutien, les rôles, les réglages du site, le journal et les bannissements définitifs restent réservés aux administrateurs.
- Un compte banni, expiré ou en cours de suppression perd ses droits de modération (`is_moderator()` / `is_admin()` vérifient aussi `is_banned` et l’état du compte).
- Un membre de l’équipe ne peut pas s’avertir, se suspendre ni se bannir lui-même. Un administrateur ne peut pas se retirer lui-même de `admin_users`.
- La récupération d’accès et le relais de confiance sont décrits dans `docs/ACCES.md`.

## Onglets de `/administration`

- **Publications** (admin et modérateur) : liste paginée (100 par page) de toutes les publications, auteur, date, nombre de signalements ouverts. Boutons : Voir, Masquer / Publier (RPC `moderate_fight`, journalisée), Supprimer (définitif, réservé aux administrateurs, retire aussi les captures du stockage).
- **Signalements** (admin et modérateur) : liste paginée des signalements avec cible (combat, record, capture, timecode, profil ou contribution de guide), libellé, tous les motifs choisis, message, auteur (ou « Compte supprimé » si anonymisé), état du combat. Boutons : Voir la cible, Retirer le contenu (combat, capture, timecode, contribution de guide ou profil ; pour un profil, la RPC `moderate_profile` efface bio, liens et avatar et anonymise le pseudo en « Compte modéré … » ; traite les signalements associés), Marquer traité, Rejeter.
- **Utilisateurs** (admin et modérateur) : comptes avec avatar, pseudo, nombre de publications, badges Admin / Modérateur / Suspendu, identifiant, historique des sanctions. Actions : Avertir, Suspendre (durée de 1, 3, 7, 14, 30 ou 90 jours), Réactiver (levée). Le bannissement définitif n’apparaît que pour les administrateurs.
- **Retraits** (admin et modérateur) : demandes de retrait déposées sans compte via `/retrait-contenu`, avec nom, adresse e-mail de réponse, type de contenu, lien ou libellé, message et note interne facultative. Boutons : Marquer traitée, Rejeter.
- **Catalogue** (admin) : gestion des donjons, boss, classes et succès (création, modification, suppression).
- **Soutenir** (admin) : liens de cagnotte et publicités de `/soutenir`, actif/masqué, ordre d’affichage, 100 entrées maximum. Voir `docs/EXPLOITATION.md` pour la CMP certifiée et `ADSENSE_CMP_CERTIFIED=true`.
- **Administrateurs** (admin) : administrateurs et modérateurs, ajout/retrait. Journalisé.
- **Site** (admin) : message global, modes de maintenance et suspensions ciblées (inscriptions, publications, captures, annonces).
- **Journal** (admin) : modifications d’administration et de modération paginées (100 par page) avec actions et tables traduites, références lisibles et résumé des champs modifiés. Les champs sensibles des demandes de retrait (nom, e-mail, lien, message, note interne) ne sont pas recopiés dans le journal.

Les conseils et ressources des pages guides peuvent être signalés depuis leur page et retirés depuis l'onglet Signalements ; leur auteur ou un administrateur peut aussi les supprimer directement, avec journalisation.

## Signalements multi-cibles

Depuis les pages concernées, un compte connecté peut signaler :

- un **combat** ou son **record** depuis la fiche combat ;
- une **capture d'écran** (bouton dédié ou sélecteur de cible) et un **timecode** depuis la fiche combat ;
- un **profil** (pseudo, avatar, bio, liens) depuis la page auteur ;
- une **contribution de guide** depuis les pages donjon, classe ou succès.

Treize motifs sont proposés (un ou plusieurs par signalement) : erreur dans les données, contenu obsolète ou vidéo supprimée/privée, record contesté ou performance invérifiable, contenu hors sujet, contenu inapproprié, spam ou publicité, insulte ou harcèlement, usurpation d'identité ou faux compte, atteinte à la vie privée, droits d'auteur, lien dangereux ou raccourci non fiable, contenu illégal, autre. L'ancienne colonne `reason` reste alimentée pour compatibilité. Un seul signalement est accepté par contenu (`target_type`, `target_id`) et par compte ; 20 signalements maximum par compte et par 24 heures (trigger `limit_fight_reports`). Un signalement sur un combat non publié ou une cible inexistante est refusé.

## Sanctions et recours

- **Avertissement** (`moderate_warn_user`) : motif de 3 à 500 caractères, historique conservé.
- **Suspension temporaire** (`moderate_suspend_user`) : échéance de 1 à 365 jours, bannissement effectif dans `banned_users.expires_at`, historique dans `user_sanctions`. Pendant la suspension, le compte peut se connecter, consulter, retirer ses contenus, exporter ses données et supprimer son compte, mais ne peut plus publier, contribuer, signaler, modifier son profil public ni modérer.
- **Bannissement définitif** (`moderate_ban_user`) : réservé aux administrateurs.
- **Levée** (`moderate_lift_user`) : supprime le bannissement actif et marque la suspension comme levée avec motif et auteur. Un modérateur ne peut pas lever la sanction d’un membre de l’équipe (admin ou modérateur) ni une sanction prononcée par un administrateur (`FORBIDDEN`) ; ces levées restent réservées aux administrateurs.
- **Modération de profil** (`moderate_profile`) : réservée à l’équipe, refuse l’auto-modération et un motif hors 3–500 caractères ; efface bio, liens et avatar, anonymise le pseudo, conserve le compte et journalise `MODERATE_PROFILE`.
- Chaque compte consulte dans « Mon compte » la section **Sanctions et recours** (type, date, échéance ou levée, motif) et un lien de contestation par e-mail prérempli avec son pseudo. Une demande de réexamen peut aussi passer par `/retrait-contenu` (« Autre contenu ou demande »).
- Toutes les actions de modération sont inscrites dans `admin_audit_log` sans révéler l'auteur du signalement à la personne sanctionnée. Un signalement et son auteur restent visibles uniquement de l'équipe.

## Retrait sans compte

`/retrait-contenu` permet à toute personne (sans compte) de déposer une demande de retrait ou de signaler une atteinte à ses droits : nom ou pseudonyme (2 à 80 caractères), adresse e-mail de réponse, type de contenu (combat, capture, profil, contribution de guide, timecode, record ou autre), lien ou libellé facultatif, message de 20 à 2000 caractères. Les demandes sont limitées à 5 par adresse e-mail sur 24 heures (RPC `submit_removal_request`), et ne sont lisibles que par l'équipe. Le trigger d'audit exclut nom, e-mail, lien, message et note interne. La demande de retrait est traitée dans l'onglet **Retraits**.

## Vidéos, liens et records

- Les fiches combat affichent une **façade locale** avant lecture : aucune requête vers YouTube, Dailymotion ou le serveur de la vidéo n'est envoyée avant le clic. Le bouton « Lire la vidéo » charge le lecteur ou la vidéo directe ; « Vérifier la disponibilité » interroge l'API oEmbed côté serveur (`/api/combats/video-status`, réponse `private, no-store`, cache 5 min, délai 4 s, limite de débit partagée `catalogue`) et propose un lien de signalement si la vidéo semble supprimée ou privée.
- Les liens externes des profils, guides et soutien refusent les schémas autres que http(s), les identifiants dans l'URL, `localhost` et les raccourcisseurs connus (`bit.ly`, `buff.ly`, `cutt.ly`, `goo.gl`, `is.gd`, `ow.ly`, `rb.gy`, `t.co`, `tinyurl.com` et leurs sous-domaines).
- Les règles de calcul et de contestation des badges sont publiées sur `/regles-records` et liées depuis les fiches combat, les profils et les pages donjon. Les badges distinguent une performance déclarée d'un record vérifié ; un signalement « record contesté » permet à la modération de masquer ou retirer le contenu, puis le badge est recalculé.

## Parcours de modération conseillé

1. Le signalement arrive dans l'onglet **Signalements** (compteur ouvert) ou la demande dans **Retraits**.
2. Vérifier la cible (bouton Voir / Voir la cible), puis selon le cas : masquer la publication, retirer le contenu signalé (combat, capture, timecode, guide ou profil), ou traiter la demande de retrait avec une note interne.
3. Marquer le signalement **traité** ou **rejeté**, la demande **traitée** ou **rejetée**.
4. En cas de manquement : **Avertir** ou **Suspendre** avec motif et durée ; un administrateur peut **Bannir définitivement**. La personne concernée retrouve l'historique dans « Mon compte » et peut contester par e-mail.
5. Vérifier les effets : le combat masqué ou retiré disparaît des pages publiques, des favoris, des résultats et des badges après expiration du cache (30 s) ; la capture retirée n'est plus servie ; le compte suspendu ne peut plus publier, contribuer, signaler ni modérer.
6. Toutes ces actions sont inscrites dans le **Journal**.

## Limites anti-spam et de conservation en vigueur

| Règle                                                      | Valeur                                                                  | Où c'est appliqué                                                |
| ---------------------------------------------------------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Délai entre deux publications                              | 60 secondes                                                             | `create_fight` (base)                                            |
| Publications par 24 h                                      | 5                                                                       | `create_fight` (base)                                            |
| Publications totales par compte                            | 100                                                                     | `create_fight` (base)                                            |
| Timecodes par utilisateur et combat                        | 20                                                                      | trigger `limit_fight_timestamps` (base) + constante TS           |
| Timecodes par utilisateur et par 24 h                      | 100                                                                     | trigger `limit_fight_timestamps` (base) + constante TS           |
| Captures par combat                                        | 6                                                                       | trigger base (`fight_screenshots`) + `MAX_SCREENSHOTS_PER_FIGHT` |
| Signalements par 24 h                                      | 20                                                                      | trigger `limit_fight_reports` (base)                             |
| Signalements par contenu et par utilisateur                | 1 (contrainte unique `target_type`, `target_id`, `reporter_id`)         | table `fight_reports`                                            |
| Demandes de retrait sans compte par e-mail et 24 h         | 5                                                                       | RPC `submit_removal_request`                                     |
| Pseudo obligatoire pour publier                            | oui                                                                     | application + `create_fight`                                     |
| Pseudo unique (casse/espaces ignorés)                      | oui, message explicite                                                  | index unique `profiles_display_name_unique` + action profil      |
| Contributions guides par utilisateur et cible              | 10                                                                      | trigger `prepare_guide_entry`                                    |
| Contributions guides par 24 h                              | 20                                                                      | trigger `prepare_guide_entry`                                    |
| Longueur titre / texte / URL d’une contribution            | 120 / 2000 / 500 caractères, URL http(s) obligatoire pour une ressource | contraintes `guide_entries` + validation formulaire              |
| Suspension temporaire                                      | 1 à 365 jours                                                           | RPC `moderate_suspend_user`                                      |
| Journaux d'audit et traces de captures modérées            | 12 mois                                                                 | purge quotidienne `delete_expired_admin_audit_log`               |
| Sanctions (avertissements, suspensions levées ou expirées) | 12 mois après échéance ou levée                                         | purge quotidienne                                                |
| Demandes de retrait                                        | 6 mois après traitement ; 12 mois maximum pour une demande non traitée  | purge quotidienne                                                |
| Bannissements temporaires expirés                          | supprimés à l'échéance                                                  | purge quotidienne                                                |

Les limites sont centralisées dans `src/lib/limits.ts` et restent des miroirs des triggers/fonctions SQL pour les messages et validations côté application. Pour modifier une limite, mettre à jour la constante TS, le mock E2E si besoin et créer une nouvelle migration (ne jamais éditer une migration déjà appliquée).

## Que faire en cas de compromission d'un compte admin ou modérateur

1. Retirer l'accès dans l'onglet Administrateurs (ou en SQL : `delete from public.moderator_users where id = '...';` ou `delete from public.admin_users where id = '...';`).
2. Vérifier le journal pour les actions récentes de ce compte.
3. Demander à la personne de sécuriser son compte Discord (mot de passe et authentification à deux facteurs). Si le compte Discord est compromis, retirer l'accès et ajouter un autre compte Discord de confiance.
4. En cas de fuite de clé `service_role`, la révoquer dans Supabase et redéployer.

## Repli si le rôle modérateur n'est pas délégué

À défaut de modérateur désigné, l'administrateur traite seul les signalements, retraits et sanctions ; le rôle dédié peut rester vide dans `moderator_users` sans bloquer le fonctionnement.
