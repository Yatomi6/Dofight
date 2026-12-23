# Phase B · Fiabilité des données

## Périmètre au 23 décembre 2026

Le 23 décembre 2026, les cinq migrations `20261222000000` à `20261222000400` déjà présentes en préproduction ont été appliquées dans l’ordre en production sous maintenance, avec rechargement de PostgREST. Le déploiement `de0f909` de la PR nº 21 accompagne le passage des captures au stockage privé. Les contrats PostgreSQL locaux (`npm run test:db`) appliquent ces cinq migrations sur une base neuve et contrôlent les garanties décrites ci-dessous. La branche `feat/phase-d` a aligné ce document sur le rôle de modérateur de la phase C et ajouté les parcours automatisés de la bêta (voir `docs/BETA.md`).

### Contrôles de livraison du 23 décembre 2026

- La CI de la révision `2f980c2` a validé 229 tests unitaires et serveur, 26 contrats PostgreSQL et 119 tests Playwright. La préproduction `5b986ce` utilise le même code applicatif. La révision suivante a isolé les ports des tests et mis à jour les documents.
- Les sauvegardes chiffrées avant et après intervention ont été vérifiées et restaurées sur des clusters locaux jetables. Le registre de production contient les cinq nouvelles versions et reste incomplet pour les versions antérieures. Les rapports de sécurité concordent avec la préproduction. L’inventaire des captures ne signale aucun écart.
- Après propagation, les deux anciennes URL publiques ont renvoyé HTTP 400. Les deux lectures par Dofight ont renvoyé HTTP 200 avec `private, no-store`. Les limites de taille et les formats acceptés sont inchangés. La maintenance est levée. La santé de la base, la recherche et les pages publiques ont été vérifiées en lecture seule.
- Avant la bêta, confirmer les sessions Discord sur deux appareils, la rotation des accès et le relais des alertes. Les validations humaines de confiance et d’accessibilité restent suivies dans la feuille de route.

## Publication et reprise

Le navigateur crée un identifiant par formulaire et conserve les champs après erreur. Le serveur vérifie le manifeste, les références existantes, les signatures PNG, JPEG ou WebP, six fichiers au maximum, 5 Mio par fichier et 3 500 000 octets au total. Le test multipart inclut une description de 10 000 caractères accentués. Le navigateur compresse les images avant envoi. Un échec au troisième fichier laisse les anciennes captures en place.

Les nouvelles images sont déposées dans le dossier du membre sous `pending/`. La RPC `save_publication` verrouille le compte et la publication, compare la révision, appelle `create_fight` ou `update_fight`, applique le manifeste et regroupe les notifications dans la même transaction. Une seconde tentative avec le même identifiant retrouve le combat. Une révision dépassée impose de copier les modifications et de recharger. Les formulaires historiques sans manifeste ne remplacent aucune capture.

Le retrait d’une ligne alimente `capture_cleanup`. La suppression physique passe par l’API Storage et la disparition de l’objet clôt la tâche. Les fichiers préparés sans ligne métier sont aussi détectés par l’inventaire. Une interruption après validation peut laisser une publication enregistrée et un nettoyage en attente. Consulter le combat avant de relancer.

1. Exécuter `psql -X -v ON_ERROR_STOP=1 -f scripts/exploitation/inventaire-captures.sql` sur la connexion d’exploitation de l’environnement visé. Garder la sortie privée. Le rapport est en lecture seule et exclut les objets récents.
2. Pour une référence sans fichier, suspendre les ajouts de captures via A4, retrouver l’image dans la sauvegarde et contrôler son empreinte avant restauration via Storage.
3. Pour un objet isolé depuis plus de 24 h, vérifier le propriétaire, la file, les opérations en cours et la sauvegarde. Faire valider le chemin par la modération. Réexécuter le rapport juste avant le retrait individuel via Storage. Ne jamais effacer les lignes de `storage.objects` en SQL.
4. Relancer le rapport et contrôler la santé. Si le propriétaire est en cours de retrait, lui laisser reprendre la procédure depuis le compte.

## Suppression de compte

Avec la confirmation SUPPRIMER, `begin_account_deletion` enregistre une demande, retire les combats et inventorie les objets y compris sans référence. Le profil reste utilisable pour la reprise. Un échec de lecture interrompt le parcours. L’action contrôle chaque lot de cent chemins. La RPC finale vérifie la propriété résiduelle avant de supprimer le profil et l’identité Auth. Les signalements et timecodes sur les combats d’autrui sont anonymisés. Un fichier possédé mais encore lié à un autre auteur bloque la finalisation et demande une intervention. Préserver la référence de cet auteur.

En préproduction, deux essais avec identités techniques jetables ont couvert le compte vide et le compte avec deux combats, deux images et un orphelin. La finalisation prématurée a été refusée. La seconde demande a restitué le même inventaire. Après nettoyage, les compteurs initiaux ont été retrouvés. Ces essais utilisent le rôle SQL du membre et l’API Storage opérateur. Il reste à faire le parcours Discord sur deux appareils, contrôler la déconnexion des deux sessions puis la réinscription.

## Permissions à vérifier

| Données                      | Visiteur                     | Auteur concerné                                         | Autre membre                                        | Administrateur                      |
| ---------------------------- | ---------------------------- | ------------------------------------------------------- | --------------------------------------------------- | ----------------------------------- |
| Combat et captures           | Lecture publiée              | Publication et édition via RPC, retrait de ses contenus | Lecture publiée                                     | Gestion, retrait isolé avec motif   |
| Profil                       | Champs publics               | Colonnes modifiables de son profil                      | Champs publics                                      | Modération selon les droits SQL     |
| Favoris, suivis, export      | Compteurs publics uniquement | Données propres                                         | Aucun accès aux listes privées                      | Aucun export d’un tiers via le site |
| Guides                       | Lecture publique             | Contributions propres                                   | Contributions propres                               | Modération                          |
| Timecodes                    | Validés                      | Validation sur son combat                               | Proposition et retrait de sa proposition en attente | Validation et retrait               |
| Signalements                 | Aucun envoi                  | Ses signalements                                        | Ses signalements                                    | Traitement                          |
| Administration et historique | Aucun                        | Aucun                                                   | Aucun                                               | Rôle vérifié côté serveur et SQL    |

Depuis la phase C, le projet distingue les administrateurs (`admin_users`, `is_admin()`) et les modérateurs restreints (`moderator_users`, `is_moderator()`, qui inclut les administrateurs) : un modérateur accède seulement aux publications, signalements, utilisateurs et demandes de retrait, sans accès au catalogue, au soutien, aux rôles, aux réglages du site, au journal ni au bannissement définitif. Les rôles sont calculés en base par `current_staff_role()` (compte banni, expiré ou en cours de suppression exclu) et vérifiés côté serveur par `requireAdmin`, `requireStaff` et `requireModerator`. Voir [MODERATION.md](MODERATION.md) et [SECURITE.md](SECURITE.md). La suspension bloque les droits d’administration, la publication, la modification du profil public, les captures, les guides, les signalements et l’ajout ou la validation des timecodes. Le membre conserve les lectures permises, ses favoris, ses suivis, l’export et la suppression du compte. Les tests de contrat contrôlent notamment le retrait de favoris et suivis, l’anonymisation et le refus de réutiliser l’ancienne identité. Exécuter `npm run test:db`, `npm run test:coverage` et `npm test`.

Le formulaire de suppression vérifie le compte affiché lors de la confirmation pour éviter de supprimer une autre session après un changement d’onglet. Deux contextes Chromium indépendants, chacun connecté à une instance SvelteKit, exercent la révocation et la réinscription contre le simulateur OAuth. Celui-ci simule l’invalidation des sessions. Le contrôle final du fournisseur Discord et de Supabase Auth sur appareils physiques reste nécessaire.

## Exercice de retrait des images

Chromium sans session, connecté au serveur de prévisualisation local et au projet Supabase de préproduction, a reçu les réponses 200, 404, 200 et 404 pour la fiche et sa capture. La miniature se décodait avant masquage et après republication. L’ancienne URL publique a renvoyé 400 à chaque étape. Les réponses de la route de capture interdisaient le stockage en cache. Ces mesures concernent ce navigateur et ce projet. Une sauvegarde chiffrée d’un PNG privé a aussi été restaurée sur PostgreSQL jetable avec empreinte conforme.

Les liens communautaires affichent le domaine et utilisent `noopener noreferrer ugc nofollow`. Après signalement, ouvrir la vidéo en navigation privée, vérifier son accessibilité et le domaine final, puis masquer le combat si nécessaire. Pour un domaine dangereux confirmé, ajouter son nom ASCII sans protocole dans `src/lib/externalLink.ts`, tester les sous-domaines et déployer par PR. Ne pas charger une URL arbitraire depuis le serveur.

## Exploitation et seuils

Le poste Linux utilise `scripts/exploitation/surveiller.sh` et les unités `dofight-surveillance.*` dans `scripts/backup/systemd`. Installer le script dans le répertoire privé des sauvegardes et les unités dans `~/.config/systemd/user/`. Les CLI GitHub et Vercel doivent y être accessibles et authentifiées. Activer avec `systemctl --user enable --now dofight-surveillance.timer`. Les alertes locales sont regroupées par état. Tester avec `bash surveiller.sh --exercice` puis `bash surveiller.sh --fin-exercice`. Le poste doit être allumé avec une session graphique disponible.

| Signal                                             | Seuil                                                           | Responsable et première action                                                 |
| -------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Santé, recherche, déploiement                      | Échec ou délai supérieur à 10 s sur la sonde locale             | Exploitation, contrôler Vercel et Supabase puis appliquer A4                   |
| Erreurs serveur, OAuth et actions en échec serveur | Erreur dans les 20 dernières minutes                            | Exploitation, vérifier la route et les codes sans recopier de contenu privé    |
| Requêtes authentifiées                             | 40 tentatives ou 24 Mo de requêtes par minute et par compte     | Exploitation, contrôler les 429 et les quotas des fournisseurs avant d’ajuster |
| Fichier manquant, nettoyage ou compte bloqué       | Référence absente immédiatement, orphelin ou attente après 24 h | Exploitation et modération, exécuter l’inventaire                              |
| GitHub Actions                                     | Dernier contrôle en échec ou vieux de plus d’une heure          | Exploitation, relancer Supervision et vérifier les contrôles locaux            |
| Sauvegarde                                         | Empreinte incorrecte ou âge supérieur à 26 h                    | Exploitation, relancer la copie et vérifier avant toute migration              |

Objectif de prise en charge proposé de 30 minutes pendant les périodes surveillées. Consigner heure, signal, périmètre, limitation, correction et retour à la normale. Le 22 décembre, le poste a détecté une exécution GitHub trop ancienne. La relance manuelle a réussi et le contrôle suivant a clôturé l’alerte. La cadence GitHub observée ne garantit pas quinze minutes. Le destinataire de secours et la réception humaine restent à confirmer.

## Ordre de bascule

1. Vérifier la copie récente et sa restauration. Installer les scripts de sauvegarde revus avec la CLI Supabase sur le poste opérateur. Confirmer que la session S3 peut lister aussi les fichiers masqués. Ne transférer aucun accès privilégié au site.
2. Passer en maintenance A4. Appliquer les trois migrations B puis les deux migrations C dans l’ordre et recharger PostgREST. Vérifier que le rapport est vide. Déployer la version validée avec la route de lecture des captures.
3. La sonde de santé renverra 503 tant que le bucket reste public. Désactiver le mode public du bucket via l’API Storage ou le tableau de bord Supabase en préservant les restrictions MIME et taille. Attendre la propagation. Vérifier l’ancienne URL sans session et le chargement via le site. Ne pas annoncer de délai de purge CDN avant mesure. Les copies déjà téléchargées ne sont pas révocables.
4. Vérifier la santé, la recherche et la sauvegarde complète, puis lever la maintenance. En cas d’incident maintenir le stockage privé, suspendre les captures et corriger en avant. Une ancienne version utilisant les URL publiques ne peut pas afficher le bucket privé.
