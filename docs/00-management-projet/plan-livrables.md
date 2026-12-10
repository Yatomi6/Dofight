# Plan des livrables — Dofight

**Statut :** Proposé

**Tâche associée :** G0.05

## 1. Objectif

Ce document définit les livrables attendus au cours du projet Dofight, leur organisation, leurs dépendances et leurs modalités de validation.

Il constitue la référence pour le suivi des productions du projet.

## 2. Principes

Le projet est décomposé en ensembles de travail selon les principes de la Work Breakdown Structure.

Chaque ensemble de travail contribue à la production d'un ou plusieurs livrables identifiables et vérifiables.

La planification distingue les tâches, les livrables, les jalons et les versions du logiciel.

## 3. Identification des livrables

Chaque livrable possède un identifiant unique respectant la convention LIV-XXX.

Un identifiant attribué ne doit pas être réutilisé pour un autre livrable, même en cas d'abandon ou de remplacement.

Un livrable peut être constitué d'un fichier, d'un ensemble de documents, d'un composant logiciel ou d'une version complète du produit.

## 4. Informations associées

Chaque livrable possède, lorsque pertinent :

- Un identifiant.
- Un nom.
- Une description.
- Un emplacement.
- Un jalon cible.
- Des dépendances.
- Des critères d'acceptation.
- Un statut.
- Une échéance.
- Une preuve de validation.

Le responsable de la production et de la validation est le responsable du projet.

## 5. Registre des livrables

Le registre est organisé selon les phases G0 à G7.

### G0

| Identifiant | Livrable | Statut |
|---|---|---|
| LIV-001 | Dépôt Git et organisation initiale | Validé |
| LIV-002 | README principal | Validé |
| LIV-003 | Méthodologie de développement | Validé |
| LIV-004 | Plan des livrables | En cours |
| LIV-005 | Gestion des exigences et MoSCoW | À produire |
| LIV-006 | Gestion des versions | À produire |
| LIV-007 | Gestion des changements | À produire |
| LIV-008 | Registre des risques | À produire |
| LIV-009 | Definition of Ready | À produire |
| LIV-010 | Definition of Done | À produire |
| LIV-011 | Stratégie Git | À produire |
| LIV-012 | Tableau GitHub Projects | À produire |
| LIV-013 | Modèles de documents et de tickets | À produire |
| LIV-014 | Instructions pour les agents IA | À produire |

### G1

| Identifiant | Livrable | Statut |
|---|---|---|
| LIV-015 | Contexte et problématique | À produire |
| LIV-016 | Étude de l'existant | À produire |
| LIV-017 | Analyse des besoins | À produire |
| LIV-018 | Étude des contraintes juridiques | À produire |
| LIV-019 | Étude de faisabilité | À produire |

### G2

| Identifiant | Livrable | Statut |
|---|---|---|
| LIV-020 | Cahier des charges | À produire |
| LIV-021 | Identification des acteurs | À produire |
| LIV-022 | Registre des exigences fonctionnelles | À produire |
| LIV-023 | Registre des exigences non fonctionnelles | À produire |
| LIV-024 | Registre des règles métier | À produire |
| LIV-025 | Cas d'utilisation et diagrammes UML | À produire |
| LIV-026 | Périmètre des versions | À produire |

### G3

| Identifiant | Livrable | Statut |
|---|---|---|
| LIV-027 | Étude comparative des technologies | À produire |
| LIV-028 | Registre des décisions architecturales | À produire |
| LIV-029 | Dictionnaire des données et dépendances fonctionnelles | À produire |
| LIV-030 | Modèle conceptuel des données | À produire |
| LIV-031 | Modèle logique et normalisation | À produire |
| LIV-032 | Modèle physique des données | À produire |
| LIV-033 | Architecture logicielle et diagrammes | À produire |
| LIV-034 | Types, interfaces et contrats des fonctions | À produire |
| LIV-035 | Étude algorithmique | À produire |
| LIV-036 | Maquettes et design system | À produire |
| LIV-037 | Stratégie et plan de tests | À produire |
| LIV-038 | Conception de la sécurité | À produire |
| LIV-039 | Matrice de traçabilité initiale | À produire |

### G4

| Identifiant | Livrable | Statut |
|---|---|---|
| LIV-040 | Environnement de développement | À produire |
| LIV-041 | Prototype technique | À produire |
| LIV-042 | Rapport de validation des choix techniques | À produire |

### G5

| Identifiant | Livrable | Statut |
|---|---|---|
| LIV-043 | Application MVP | À produire |
| LIV-044 | Suite de tests automatisés | À produire |
| LIV-045 | Matrice de traçabilité actualisée | À produire |
| LIV-046 | Rapport de validation du MVP | À produire |

### G6

| Identifiant | Livrable | Statut |
|---|---|---|
| LIV-047 | Infrastructure et documentation de déploiement | À produire |
| LIV-048 | Application bêta | À produire |
| LIV-049 | Catalogue et bibliothèque initiale | À produire |
| LIV-050 | Rapport des tests utilisateurs | À produire |
| LIV-051 | Rapport de sécurité et de préparation au lancement | À produire |
| LIV-052 | Documentation utilisateur | À produire |

### G7

| Identifiant | Livrable | Statut |
|---|---|---|
| LIV-053 | Application V1.0.0 | À produire |
| LIV-054 | Rapport de performances et d'évaluation | À produire |
| LIV-055 | Rapport final et perspectives | À produire |

Les livrables sont ajoutés, modifiés ou abandonnés conformément aux règles de gestion des changements.

## 6. Cycle de vie

Les statuts autorisés sont :

| Statut | Description |
|---|---|
| À produire | Production non commencée |
| En cours | Production en cours |
| En revue | Vérification du livrable |
| À réviser | Corrections nécessaires |
| Validé | Critères d'acceptation satisfaits |
| Remplacé | Livrable remplacé par une autre production |
| Abandonné | Livrable retiré du périmètre |

Un blocage peut être signalé indépendamment du statut.

## 7. Dépendances

Les dépendances entre livrables sont identifiées afin de déterminer les prérequis nécessaires à leur production ou à leur validation.

Une dépendance peut être fonctionnelle, technique, organisationnelle ou externe.

La production anticipée d'un livrable est possible lorsque ses hypothèses et ses dépendances non résolues sont explicitement identifiées.

## 8. Critères d'acceptation

Chaque livrable possède des critères d'acceptation adaptés à sa nature.

Ces critères doivent être définis avant sa validation et, autant que possible, avant sa production.

Un livrable ne peut être considéré comme validé que si :

- Son contenu attendu est disponible.
- Ses critères d'acceptation sont satisfaits.
- Les dépendances nécessaires sont résolues.
- La Definition of Done applicable est respectée.
- Une preuve de validation est disponible.

Les critères détaillés peuvent être renseignés dans le présent document ou dans les documents spécialisés associés.

## 9. Jalons de validation

| Jalon | Livrables associés | Objectif |
|---|---|---|
| G0 | LIV-001 à LIV-014 | Valider l'organisation du projet |
| G1 | LIV-015 à LIV-019 | Valider la pertinence et la faisabilité |
| G2 | LIV-020 à LIV-026 | Valider les spécifications |
| G3 | LIV-027 à LIV-039 | Valider la conception |
| G4 | LIV-040 à LIV-042 | Vérifier les choix techniques |
| G5 | LIV-043 à LIV-046 | Valider le MVP |
| G6 | LIV-047 à LIV-052 | Autoriser le lancement |
| G7 | LIV-053 à LIV-055 | Valider la livraison et le bilan |

Le passage de chaque jalon nécessite une revue formalisée.

## 10. Revues de jalon

Une revue permet de vérifier :

- L'état des livrables associés.
- Le respect des critères d'acceptation.
- Les risques et anomalies identifiés.
- La résolution des dépendances bloquantes.
- La conformité aux objectifs de la phase.

Trois décisions sont possibles :

- Go : passage autorisé.
- Conditional Go : passage autorisé sous conditions documentées.
- No Go : passage refusé jusqu'à résolution des problèmes identifiés.

Une validation conditionnelle ne permet pas de contourner un critère indispensable, une obligation légale ou une contrainte de sécurité bloquante.

Les comptes rendus sont conservés dans le dossier revues/.

## 11. Planification

Les échéances et charges de travail sont estimées progressivement en fonction du périmètre, des dépendances et des ressources disponibles.

Les estimations sont révisables et ne constituent pas des engagements tant qu'elles n'ont pas été validées.

## 12. Suivi et traçabilité

Le suivi repose sur les outils suivants :

| Outil | Responsabilité |
|---|---|
| ROADMAP.md | Suivi des grandes phases |
| plan-livrables.md | Registre des productions attendues |
| GitHub Issues | Gestion des tâches |
| GitHub Projects | Suivi opérationnel |
| Pull Requests | Revue des modifications |
| Git | Historique des productions |
| revues/ | Comptes rendus des validations |

Les preuves de validation peuvent prendre la forme de références vers des Pull Requests, des commits, des rapports de tests ou des comptes rendus de revue.

## 13. Gestion des modifications

Le plan des livrables est un document évolutif.

Toute modification significative du périmètre, des dépendances ou des critères d'acceptation doit être justifiée.

Les livrables déjà validés peuvent faire l'objet d'une nouvelle revue lorsqu'un changement remet en cause leur conformité.