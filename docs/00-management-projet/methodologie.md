# Méthodologie de développement — Dofight

**Statut :** Proposée

**Tâche associée :** G0.04

## 1. Objectifs

Ce document définit la méthodologie de développement et les principes de management appliqués au projet Dofight.

Les objectifs de cette méthodologie sont les suivants :

- Organiser progressivement la réalisation du projet.
- Assurer la traçabilité des besoins et des exigences.
- Justifier les décisions techniques et architecturales.
- Garantir la qualité et la maintenabilité du logiciel.
- Limiter les risques liés au développement.
- Permettre une évolution progressive du produit.
- Garantir la compréhension personnelle du système développé.

## 2. Contexte et contraintes

Dofight est un projet individuel de développement logiciel ayant une double finalité : proposer une application web communautaire utilisable par les joueurs de DOFUS et constituer un projet personnel d'apprentissage du génie logiciel.

La méthodologie doit donc concilier :

- La rigueur de conception.
- La production de livrables documentaires.
- La flexibilité du développement.
- Les ressources limitées d'un développeur individuel.
- L'utilisation supervisée d'outils d'intelligence artificielle.
- L'évolution des besoins de la communauté.

## 3. Étude des méthodologies

### 3.1. Modèle en cascade

Le modèle en cascade repose sur une succession structurée de phases de développement.

Il facilite la planification et la documentation, mais son caractère séquentiel limite l'intégration de changements tardifs.

### 3.2. Cycle en V

Le cycle en V associe les différentes phases de spécification et de conception à des phases de vérification et de validation.

Cette approche favorise la traçabilité des exigences, la préparation des tests et la justification des choix de conception.

Sa forme traditionnelle peut néanmoins manquer de flexibilité pour un produit amené à évoluer régulièrement.

### 3.3. Scrum

Scrum est un cadre de travail agile reposant notamment sur des itérations limitées dans le temps, un backlog, des objectifs et des revues régulières.

Certaines de ses pratiques sont pertinentes pour Dofight. Cependant, son application intégrale serait peu adaptée aux ressources et à l'organisation individuelle du projet.

### 3.4. Kanban

Kanban permet de visualiser et de piloter le flux de travail, de limiter le travail en cours et d'identifier les blocages.

Sa souplesse le rend particulièrement adapté à un projet individuel.

### 3.5. Développement itératif et incrémental

Le développement itératif consiste à améliorer progressivement le logiciel.

Le développement incrémental consiste à enrichir progressivement le produit par l'ajout de nouvelles fonctionnalités.

Ces deux approches permettent de construire des versions intermédiaires utilisables et de prendre en compte les retours des utilisateurs.

## 4. Méthodologie retenue

Dofight adopte une méthodologie hybride combinant :

- Une organisation globale par phases et jalons de validation.
- Une démarche de conception et de validation inspirée du cycle en V.
- Un développement itératif et incrémental.
- Une gestion opérationnelle des tâches fondée sur Kanban.
- Une priorisation des exigences par la méthode MoSCoW.

Cette approche vise à conserver la rigueur documentaire des méthodes traditionnelles tout en bénéficiant de la flexibilité des méthodes agiles.

Il ne s'agit pas d'une application intégrale de Scrum ou du cycle en V, mais d'une adaptation de plusieurs pratiques aux contraintes du projet.

## 5. Organisation du projet

### 5.1. Niveau stratégique

Le projet est organisé en phases principales :

| Jalon | Phase |
|---|---|
| G0 | Initialisation et management |
| G1 | Étude préalable et faisabilité |
| G2 | Spécifications fonctionnelles |
| G3 | Conception technique |
| G4 | Prototype technique |
| G5 | Développement du MVP |
| G6 | Bêta et préparation du lancement |
| G7 | Livraison et bilan |

Chaque phase possède des objectifs, des livrables et des critères de validation.

La progression globale est suivie dans le fichier ROADMAP.md.

### 5.2. Niveau tactique

Le développement est organisé autour de versions successives du logiciel.

Chaque version définit :

- Un objectif.
- Un périmètre fonctionnel.
- Des exigences associées.
- Des priorités.
- Des critères de validation.

Les fonctionnalités sont priorisées à l'aide de la méthode MoSCoW.

### 5.3. Niveau opérationnel

L’issue porte l’objectif, les critères et les blocages. GitHub Projects affiche les issues utiles au travail en cours avec les états **Backlog**, **Ready**, **In Progress**, **Review** et **Done**.

- Backlog → Ready lorsque le résultat, sa vérification et les prérequis sont suffisamment clairs.
- Ready → In Progress au démarrage. Limiter le travail en cours à une tâche principale, revue comprise.
- In Progress → Review lorsque le résultat et les preuves peuvent être relus. Inclure les tests et corrections de revue dans la même issue.
- Review → Done après décision humaine et vérification de l’intégration si la tâche modifie le dépôt.

Indiquer les blocages dans l’issue, avec la condition de reprise. Mettre explicitement la tâche en pause si une autre doit la remplacer. Créer les issues utiles au prochain objectif au fur et à mesure.

## 6. Cycle de travail

1. Décrire le besoin, le résultat observable et la vérification dans l’issue.
2. Choisir les éléments de spécification et de conception nécessaires pour décider ou réaliser le changement.
3. Réaliser le changement, produire les preuves pertinentes et relire le résultat.
4. Si le changement touche le dépôt, l’intégrer via une PR après revue humaine et vérifier le résultat sur `main`.
5. Consigner la preuve de clôture dans l’issue. Réconcilier la roadmap et le plan au jalon, ou plus tôt si leur état est nécessaire à une décision.

La [DoR](definition-of-ready.md) et la [DoD](definition-of-done.md) détaillent les critères à appliquer selon la nature du travail.

## 7. Pratiques complémentaires

Les pratiques suivantes sont intégrées progressivement au projet :

| Pratique | Objectif |
|---|---|
| MoSCoW | Priorisation des exigences |
| SMART | Définition d'objectifs vérifiables |
| ADR | Justification des décisions architecturales |
| UML | Modélisation fonctionnelle et logicielle |
| Merise | Modélisation des données |
| Definition of Ready | Préparation des tâches |
| Definition of Done | Validation des tâches |
| GitHub Flow | Gestion des branches |
| Conventional Commits | Structuration des messages de commit |
| Semantic Versioning | Gestion des versions |
| Traçabilité | Correspondance entre besoins, exigences, code et tests |
| CI/CD | Automatisation des vérifications et du déploiement |

Ces pratiques sont détaillées dans les documents spécialisés du projet.

## 8. Utilisation de l'intelligence artificielle

L'intelligence artificielle est utilisée comme outil d'assistance à la conception, à l'implémentation, à la documentation et à la vérification du logiciel.

Les décisions fonctionnelles, techniques et architecturales restent sous la responsabilité du développeur.

Le code généré avec l'assistance d'une intelligence artificielle doit être :

- Relu.
- Compris.
- Testé.
- Validé.
- Documenté lorsque nécessaire.

Une fonctionnalité ne peut pas être considérée comme terminée uniquement parce qu'une intelligence artificielle a produit une implémentation fonctionnelle.

Le développeur doit pouvoir expliquer son fonctionnement, justifier ses choix techniques et réaliser des modifications simples de manière autonome.

Les contributions de l'intelligence artificielle sont mentionnées dans le journal de développement lorsque cela est pertinent.

Les instructions opérationnelles destinées aux agents sont définies dans le fichier AGENTS.md.

## 9. Amélioration continue

La méthodologie peut évoluer au cours du projet.

Des revues régulières permettent d'identifier :

- Les difficultés rencontrées.
- Les pratiques inefficaces.
- Les problèmes de qualité.
- Les écarts de planification.
- Les améliorations possibles.

Les changements significatifs de méthodologie sont documentés et justifiés.

L'objectif est de conserver une organisation rigoureuse sans introduire de procédures disproportionnées par rapport aux besoins du projet.