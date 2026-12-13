# Gestion des changements — Dofight

**Statut :** Proposée

**Tâche associée :** G0.08

**Livrable :** LIV-007

## 1. Objectif

Ce document définit les conventions et procédures de gestion des changements appliquées au projet Dofight.

Il vise à :

- Maîtriser les évolutions du périmètre.
- Préserver la cohérence des spécifications.
- Identifier les conséquences des modifications.
- Garantir la traçabilité des décisions.
- Limiter les risques de régression.
- Préserver l'intégrité des données.
- Éviter l'élargissement incontrôlé du périmètre.

## 2. Principes

Le projet accepte l'évolution des besoins, des exigences, des règles métier, des technologies et de l'architecture.

Les changements doivent toutefois être proportionnés à leur valeur, à leurs conséquences et aux ressources disponibles.

Une modification significative ne doit pas être implémentée avant son analyse et son approbation, sauf intervention urgente justifiée.

La procédure appliquée dépend de la nature, de l'importance et de l'urgence du changement.

## 3. Classification des changements

Les changements peuvent notamment concerner :

- L'ajout d'une fonctionnalité.
- La modification d'une exigence.
- La modification d'une règle métier.
- La correction d'une anomalie.
- Une décision architecturale.
- La réduction de la dette technique.
- La sécurité.
- La documentation.
- Une contrainte externe.

Une correction d'anomalie vise à rétablir la conformité du logiciel aux spécifications.

Une modification fonctionnelle significative entraîne une évolution des spécifications.

## 4. Niveaux de changement

| Niveau | Description | Procédure |
|---|---|---|
| N1 | Modification mineure sans impact significatif | Commit ou issue classique |
| N2 | Modification locale nécessitant une analyse limitée | Issue et analyse simplifiée |
| N3 | Modification significative d'une référence validée ou d'un engagement du projet | Change Request complète |
| N4 | Incident critique nécessitant une intervention urgente | Procédure accélérée |

Le niveau est déterminé par les conséquences du changement et non uniquement par le volume de code modifié.

Une fiche de changement est réservée aux modifications qui affectent significativement une référence validée, le périmètre du MVP ou un engagement important. Pour un ajustement local, consigner le motif, l’impact et la décision dans l’issue ou la PR.

## 5. Identification des demandes

Les demandes de changement significatives possèdent un identifiant unique au format CR-XXX.

Les identifiants sont permanents et ne sont pas réutilisés.

Les demandes sont conservées dans le dossier changements/ selon la convention :

CR-XXX-nom-explicite.md

Le fichier changements/README.md constitue le registre central des demandes.

Le fichier changements/TEMPLATE.md définit leur structure.

## 6. Contenu d'une demande

Une Change Request contient notamment :

- Son identifiant et son intitulé.
- Sa date et son origine.
- Sa classification.
- Son contexte.
- La description de la modification.
- Sa justification.
- Les objectifs attendus.
- Les éléments affectés.
- L'analyse d'impact.
- Les alternatives envisagées.
- La charge estimée.
- Les risques.
- La décision.
- La version cible lorsque applicable.
- Les actions associées.
- Les critères de vérification.
- Les preuves de réalisation.

## 7. Processus de gestion

Une demande significative suit les étapes suivantes :

1. Soumission.
2. Qualification.
3. Analyse d'impact.
4. Étude des alternatives.
5. Décision.
6. Planification.
7. Actualisation des spécifications et de la conception.
8. Implémentation.
9. Vérification.
10. Clôture.

Ces étapes sont adaptées à la complexité du changement.

## 8. Analyse d'impact

L'analyse d'impact identifie les conséquences directes et indirectes du changement sur :

- Les besoins.
- Les exigences fonctionnelles et non fonctionnelles.
- Les règles métier.
- Les cas d'utilisation.
- Les livrables.
- Les modèles de données.
- L'architecture logicielle.
- Les types et contrats des fonctions.
- Les algorithmes.
- Les interfaces.
- Les données existantes.
- La sécurité et la conformité.
- Les tests.
- Les versions.
- Les dépendances.
- Les coûts et délais.
- L'exploitation et la maintenance.

Les dimensions sans conséquence identifiée peuvent être déclarées non applicables.

Les hypothèses et incertitudes significatives sont documentées.

## 9. Évaluation et décision

L'évaluation d'une demande prend notamment en compte :

- La valeur apportée aux utilisateurs.
- L'alignement avec les objectifs du projet.
- L'urgence.
- La faisabilité.
- La charge nécessaire.
- Les dépendances.
- Les risques introduits ou réduits.
- Les conséquences sur les engagements existants.

Les décisions possibles sont :

- Acceptée.
- Refusée.
- Reportée.

Toute décision significative est justifiée.

L'acceptation d'un changement ne constitue pas automatiquement une autorisation de l'intégrer à la version en cours.

## 10. Cycle de vie

Les statuts des demandes sont :

| Statut | Description |
|---|---|
| Soumise | Demande identifiée |
| En analyse | Conséquences et alternatives étudiées |
| Acceptée | Modification approuvée |
| Refusée | Modification rejetée |
| Reportée | Décision ou réalisation différée |
| Planifiée | Réalisation intégrée au programme |
| En cours | Modification en cours de réalisation |
| En vérification | Conformité et régressions examinées |
| Clôturée | Traitement terminé et preuves enregistrées |
| Annulée | Demande retirée avant réalisation complète |

Les demandes refusées, annulées ou reportées restent identifiables afin de conserver l'historique des décisions.

## 11. Maîtrise du périmètre

Les nouvelles fonctionnalités sont identifiées et priorisées avant leur intégration dans une version.

La méthode MoSCoW est appliquée conformément au document gestion-exigences.md.

Une modification significative du périmètre d'une version nécessite une analyse de ses conséquences sur la capacité disponible et les critères de livraison.

Une exigence Must have ne peut pas être retirée silencieusement.

Toute modification de son caractère indispensable doit être explicitement justifiée et validée.

Les obligations légales et les exigences essentielles de sécurité restent applicables.

## 12. Gestion des références validées

Les baselines représentent des états de référence validés et identifiables du projet.

Une modification significative d'une baseline nécessite une analyse d'impact et une nouvelle validation des éléments concernés.

Les anciennes références sont conservées dans Git.

Une nouvelle baseline peut être créée après validation des modifications.

Les tags de référence ne sont pas déplacés silencieusement.

## 13. Gestion de configuration

Les éléments de configuration du projet sont identifiés, versionnés et maintenus de manière cohérente.

Ils comprennent notamment :

- Les spécifications.
- Les modèles et diagrammes.
- Le code source.
- Les dépendances.
- Les migrations de données.
- Les fichiers de configuration non secrets.
- Les tests.
- Les scripts d'infrastructure.
- Les versions publiées.

Les modifications d'un élément nécessitent la vérification des autres éléments qui en dépendent.

Les secrets et les données privées ne doivent pas être intégrés au dépôt.

## 14. Dette technique

Les compromis techniques significatifs sont identifiés et justifiés.

La dette technique est suivie à travers des GitHub Issues dédiées.

Une tâche de dette technique précise :

- Le compromis effectué.
- Sa justification.
- Ses conséquences.
- Les risques associés.
- Les conditions de traitement.
- Les actions envisagées.

Le traitement de la dette est priorisé en fonction des besoins de qualité, de sécurité, de maintenabilité et de performance.

## 15. Changements urgents

Une intervention urgente peut être nécessaire en présence d'un incident critique, d'une vulnérabilité ou d'un risque majeur pour les données.

La procédure accélérée comprend :

1. Évaluation et limitation des conséquences.
2. Identification de la version affectée.
3. Préparation d'une correction ciblée.
4. Exécution des vérifications essentielles.
5. Autorisation humaine du déploiement.
6. Vérification de la résolution.
7. Intégration de la correction dans les branches concernées.
8. Documentation et revue après intervention.

Les contrôles nécessaires à la sécurité et à l'intégrité des données ne sont pas supprimés.

Les changements significatifs réalisés en urgence sont documentés a posteriori.

## 16. Traçabilité

Une demande de changement peut être associée à :

- Des besoins.
- Des exigences.
- Des règles métier.
- Des cas d'utilisation.
- Des livrables.
- Des ADR.
- Des GitHub Issues.
- Des Pull Requests.
- Des commits.
- Des tests.
- Des versions.

Les éléments modifiés et leurs références sont actualisés avant la clôture du changement.

## 17. Responsabilités

Le responsable du projet assure la qualification, l'évaluation et l'approbation des changements.

Il examine les conséquences fonctionnelles, organisationnelles, techniques et qualitatives des décisions.

L'intelligence artificielle peut assister l'analyse d'impact, la comparaison des alternatives et la préparation des modifications.

Elle ne peut pas approuver seule une demande significative, modifier silencieusement une baseline ou autoriser une intervention en production.

## 18. Clôture

Une demande acceptée et réalisée peut être clôturée lorsque :

- Les modifications approuvées ont été réalisées.
- Les spécifications et documents concernés sont actualisés.
- Les critères de vérification sont satisfaits.
- Les tests de non-régression nécessaires ont été exécutés.
- Les preuves de réalisation sont disponibles.
- Les risques résiduels sont évalués.
- La traçabilité est actualisée.
- Le responsable du projet a validé le résultat.