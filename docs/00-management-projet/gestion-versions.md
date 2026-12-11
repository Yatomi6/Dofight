# Gestion des versions — Dofight

**Statut :** Proposée

**Tâche associée :** G0.07

**Livrable :** LIV-006

## 1. Objectif

Ce document définit les conventions de versionnement, les modalités de préparation des livraisons et les principes d'évolution du logiciel Dofight.

Il vise à garantir :

- L'identification précise des versions.
- La traçabilité des modifications.
- La qualité des livraisons.
- La maîtrise des évolutions fonctionnelles et techniques.
- La préservation des données utilisateurs.
- La possibilité de récupérer un état opérationnel en cas d'incident.

## 2. Convention de versionnement

Dofight adopte une convention inspirée du Semantic Versioning 2.0.0.

Les versions respectent le format :

MAJOR.MINOR.PATCH

| Composante | Signification |
|---|---|
| MAJOR | Changement incompatible avec le contrat public du logiciel |
| MINOR | Ajout compatible de fonctionnalités |
| PATCH | Correction compatible |

L'incrémentation d'une composante entraîne la remise à zéro des composantes situées à sa droite.

Le contrat public du logiciel est défini avant la première version stable. Il peut notamment inclure les API publiques, les formats d'échange et les interfaces documentées.

Les modifications internes ne constituent pas automatiquement des ruptures de compatibilité.

## 3. Développement initial

Les versions 0.x.y correspondent au développement initial du logiciel.

Durant cette période, les interfaces publiques et les fonctionnalités peuvent évoluer sans garantie de stabilité définitive.

La convention interne suivante est retenue :

- Les évolutions fonctionnelles significatives entraînent une incrémentation mineure.
- Les corrections compatibles entraînent une incrémentation corrective.
- La première version stable porte le numéro 1.0.0.

La première version du prototype est envisagée sous le numéro 0.1.0.

## 4. Préversions

Les préversions peuvent être identifiées à l'aide des suffixes suivants :

- alpha.N : version de développement et de validation interne.
- beta.N : version destinée à une validation élargie.
- rc.N : version candidate à la livraison stable.

Exemples :

- 1.0.0-alpha.1
- 1.0.0-beta.1
- 1.0.0-rc.1
- 1.0.0

L'utilisation de chaque étape dépend des besoins de validation du produit.

## 5. Cycle de maturation

| Étape | Objectif |
|---|---|
| Prototype | Vérifier la faisabilité technique |
| Alpha | Valider progressivement les fonctionnalités |
| MVP | Fournir un produit minimal apportant une valeur réelle |
| Bêta | Évaluer le logiciel auprès des utilisateurs |
| Release Candidate | Vérifier la conformité d'une version candidate |
| Version stable | Livrer un produit satisfaisant ses engagements |
| Maintenance | Corriger et faire évoluer le produit |

Le MVP constitue un objectif fonctionnel et non une catégorie de version SemVer.

Le contenu détaillé de chaque version est défini pendant la phase de spécification.

## 6. Périmètre des versions

Chaque version possède un périmètre documenté comprenant :

- Son objectif.
- Son public cible.
- Les exigences concernées.
- Les priorités MoSCoW.
- Les fonctionnalités explicitement exclues.
- Les dépendances.
- Les risques.
- Les critères de livraison.

Les documents de référence sont conservés dans docs/02-specifications/perimetre-versions/.

Les modifications significatives du périmètre sont soumises à la procédure de gestion des changements.

## 7. Gestion des références Git

Les versions officielles du logiciel sont identifiées à l'aide de tags Git annotés.

| Type | Convention |
|---|---|
| Version stable | vX.Y.Z |
| Préversion | vX.Y.Z-suffixe.N |
| Baseline | baseline-domaine-vN |
| Jalon | milestone-GN |

Chaque tag de livraison identifie un commit précis du dépôt.

Les tags des versions déjà publiées ne sont pas déplacés ou réutilisés.

Les versions significatives peuvent faire l'objet d'une GitHub Release.

La publication d'une release ne constitue pas automatiquement une autorisation de déploiement en production.

## 8. Gestion des branches

Le développement repose sur une branche principale main et des branches de travail temporaires.

Les fonctionnalités sont intégrées après revue et validation.

Une branche permanente de développement ou de maintenance n'est créée que si les besoins du projet le justifient.

La stratégie détaillée de gestion des branches est définie dans le document strategie-git.md.

## 9. Processus de livraison

La préparation d'une livraison comprend :

1. Définition du périmètre.
2. Priorisation des exigences.
3. Réalisation des fonctionnalités.
4. Intégration et validation du code.
5. Préparation d'une version candidate.
6. Exécution des vérifications et tests.
7. Analyse des anomalies et risques résiduels.
8. Mise à jour du numéro de version et du changelog.
9. Validation humaine de la livraison.
10. Création du tag Git.
11. Construction et déploiement de la version.
12. Vérifications après déploiement.
13. Confirmation de la livraison ou déclenchement d'une procédure de récupération.

Le déploiement doit utiliser un artefact identifiable correspondant à la version validée.

## 10. Critères de livraison

Une version stable ne peut être livrée que lorsque :

- Toutes les exigences Must have sont satisfaites et vérifiées.
- Les règles métier applicables sont respectées.
- Les tests bloquants réussissent.
- Aucun défaut critique connu ne compromet la livraison.
- Les risques résiduels sont évalués et acceptés.
- Les migrations nécessaires ont été vérifiées.
- Les sauvegardes nécessaires sont disponibles.
- La documentation et le changelog sont actualisés.
- Une procédure de récupération est disponible.
- Le responsable du projet a autorisé la livraison.

Les versions expérimentales et préversions disposent de critères adaptés à leur objectif et à leur public cible.

Les obligations légales et les contraintes de sécurité applicables restent obligatoires.

## 11. Stabilisation

Une période de stabilisation peut être définie avant la livraison d'une version.

Pendant cette période, les nouvelles fonctionnalités sont reportées, sauf décision justifiée.

Les modifications concernent principalement les corrections, la sécurité, la documentation et les éléments indispensables à la livraison.

## 12. Changelog

Le fichier CHANGELOG.md conserve les changements significatifs du logiciel.

Il repose sur les catégories suivantes :

- Added.
- Changed.
- Deprecated.
- Removed.
- Fixed.
- Security.

La section Unreleased contient les modifications non encore publiées.

Lors d'une livraison, les modifications concernées sont transférées dans une section identifiée par le numéro et la date de publication de la version.

Le changelog complète l'historique Git sans le reproduire intégralement.

## 13. Environnements

Le projet distingue les environnements suivants :

| Environnement | Rôle |
|---|---|
| Development | Développement local |
| Testing | Exécution des tests |
| Staging | Validation de préproduction |
| Production | Utilisation réelle du logiciel |

Ces environnements peuvent être permanents ou temporaires selon leurs besoins.

Les données de développement et de test sont isolées des données réelles de production.

La configuration et les secrets sont adaptés à chaque environnement.

## 14. Migrations de données

Les modifications de la structure et du contenu de la base de données sont réalisées à l'aide de migrations versionnées lorsque nécessaire.

Les migrations doivent :

- Être reproductibles.
- Être conservées dans le dépôt Git.
- Être testées avant leur application en production.
- Préserver l'intégrité des données.
- Faire l'objet d'une analyse d'impact en cas de modification destructive.
- Disposer d'une stratégie de récupération adaptée.

Une migration déjà appliquée dans un environnement partagé ne doit pas être modifiée silencieusement.

Les évolutions compatibles sont privilégiées lorsque cela facilite les déploiements et les retours arrière.

## 15. Récupération et rollback

Une procédure de récupération est définie pour les déploiements en production.

Elle peut comprendre :

- Le redéploiement d'une version antérieure compatible.
- La désactivation d'une fonctionnalité.
- L'application d'une migration corrective.
- La restauration de données lorsque nécessaire.
- La livraison d'une nouvelle version corrective.

La stratégie retenue doit prendre en compte la compatibilité entre le logiciel, les données et l'infrastructure.

Une restauration susceptible d'entraîner une perte de données nécessite une analyse et une validation explicites.

## 16. Activation progressive des fonctionnalités

Des Feature Flags peuvent être introduits lorsque les besoins du projet le justifient.

Ils permettent notamment :

- De tester une fonctionnalité auprès d'utilisateurs sélectionnés.
- D'activer progressivement une fonctionnalité.
- De désactiver rapidement une fonctionnalité défaillante.

Ils ne remplacent pas les mécanismes d'autorisation et de contrôle des accès.

Les Feature Flags devenus inutiles doivent être retirés.

## 17. Automatisation

La construction, les tests et le déploiement pourront être progressivement automatisés par une chaîne CI/CD.

L'automatisation ne supprime pas les critères de validation définis dans ce document.

Les déploiements en production restent soumis à une autorisation explicite du responsable du projet, tant qu'une autre procédure n'a pas été formellement adoptée.

## 18. Responsabilités

Le responsable du projet valide :

- Le périmètre des versions.
- Leur numérotation.
- Les critères de livraison.
- Les risques résiduels.
- Les opérations de déploiement.
- Les opérations de récupération.

Les agents d'intelligence artificielle peuvent assister la préparation et la vérification des versions, mais ne peuvent pas décider seuls de leur publication en production.

## 19. Références

- Semantic Versioning : https://semver.org/lang/fr/
- Keep a Changelog : https://keepachangelog.com/fr/1.1.0/
- GitHub Releases : https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases