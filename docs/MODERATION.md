# Modération et administration

## Accès administrateur

L'identifiant `87e04ad3-ec47-493b-821b-91c7387930b4` (ancien compte Yatomi, créé par e-mail) est ajouté à `public.admin_users` par la migration `20261219001400_production_hardening.sql`. Avec l’authentification Discord uniquement, cet ancien compte ne peut plus se connecter : se connecter via Discord, récupérer le nouvel identifiant dans l’onglet « Utilisateurs » de `/administration`, l’ajouter à `public.admin_users` (onglet « Administrateurs »), puis retirer l’ancien si nécessaire. Un administrateur accède à `/administration` depuis le lien « Gérer le catalogue et la modération » de « Mon compte ».

Un administrateur ne peut pas se retirer lui-même ni se suspendre lui-même (garde-fou dans l'interface).

## Onglets de `/administration`

- **Publications** : liste toutes les publications (y compris masquées), auteur, date, nombre de signalements ouverts. Boutons : Voir, Masquer / Publier (modère la visibilité), Supprimer (définitif ; les captures du combat dans le bucket `fight-screenshots` sont supprimées aussi).
- **Signalements** : liste des signalements avec tous les motifs choisis (erreur de données, contenu inapproprié, hors sujet, harcèlement), message, auteur, état du combat. Boutons : Voir, Marquer traité, Rejeter.
- **Utilisateurs** : profils, nombre de publications, statut admin/suspendu, identifiant. Boutons : Suspendre (avec motif), Réactiver.
- **Catalogue** : gestion des combats (donjons), boss, classes, succès (création, modification, suppression), comme auparavant.
- **Soutenir** : gestion des contenus de la page publique `/soutenir` : liens de cagnottes/soutien et publicités (iframe, bannière cliquable ou Google AdSense), actif/masqué et ordre d’affichage, 100 entrées maximum. Toutes les URL doivent être en https. Les modifications sont inscrites au Journal (trigger `audit_support_entries`). Les publicités ne s’affichent qu’après accord du visiteur et uniquement sur `/soutenir`.
- **Administrateurs** : liste, ajout d'un utilisateur ayant un profil, retrait (sauf soi-même).
- **Journal** : 150 dernières modifications d'administration (qui, quand, table, ligne, anciennes/nouvelles valeurs).

Les conseils et ressources des pages guides sont modérés directement depuis la page concernée : leur auteur ou un administrateur peut les supprimer ; les modifications faites par un administrateur sur ces contributions sont inscrites au Journal (trigger `audit_guide_entries`).

## Parcours de modération conseillé

1. Un utilisateur signale un combat depuis sa fiche (`Signaler ce combat`, un ou plusieurs motifs à cocher + message).
2. L'onglet **Signalements** affiche le compteur de signalements ouverts.
3. Vérifier le combat (bouton Voir), puis selon le cas :
   - **Masquer** la publication dans l'onglet Publications (elle disparaît du site mais reste en base et dans le compte de l'auteur avec la mention « Masquée ») ;
   - **Supprimer** la publication si elle est clairement illicite ou spam ;
   - l'auteur peut toujours supprimer sa propre publication depuis « Mon compte ».
4. Marquer le signalement **traité** ou **rejeté**.
5. En cas de récidive ou de spam ciblé : **Suspendre** le compte avec un motif. Un compte suspendu ne peut plus publier ni signaler ; il peut toujours se connecter et supprimer son compte.
6. Toutes ces actions sont inscrites automatiquement dans le **Journal**.

## Limites anti-spam en vigueur

| Règle | Valeur | Où c'est appliqué |
| --- | --- | --- |
| Délai entre deux publications | 60 secondes | `create_fight` (base) |
| Publications par 24 h | 5 | `create_fight` (base) |
| Publications totales par compte | 100 | `create_fight` (base) |
| Signalements par 24 h | 20 | trigger `limit_fight_reports` |
| Signalements par combat et par utilisateur | 1 (contrainte unique) | table `fight_reports` |
| Pseudo obligatoire pour publier | oui | application + `create_fight` |
| Pseudo unique (casse/espaces ignorés) | oui | index unique `profiles_display_name_unique` |
| Contributions guides par utilisateur et cible | 10 | trigger `prepare_guide_entry` (base) |
| Contributions guides par 24 h | 20 | trigger `prepare_guide_entry` (base) |
| Longueur titre / texte / URL d’une contribution | 120 / 2000 / 500 caractères, URL http(s) obligatoire pour une ressource | contraintes `guide_entries` + validation formulaire |

Pour modifier ces limites, créer une nouvelle migration qui remplace `public.create_fight` ou `public.limit_fight_reports` (ne pas éditer la migration déjà appliquée).

## Que faire en cas de compromission d'un compte admin

1. Retirer l'accès dans l'onglet Administrateurs (ou en SQL : `delete from public.admin_users where id = '...';`).
2. Vérifier le journal pour les actions récentes de ce compte.
3. Demander à la personne de sécuriser son compte Discord (mot de passe et authentification à deux facteurs). Si le compte Discord est compromis, retirer l’accès administrateur et ajouter un autre compte Discord de confiance.
4. En cas de fuite de clé `service_role`, la révoquer dans Supabase et redéployer.
