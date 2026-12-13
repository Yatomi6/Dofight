# Plan des livrables — Dofight

**Statut :** Validé — document évolutif

**Tâche associée :** G0.05

**Livrable :** LIV-004

## 1. Objectif

Ce document définit les livrables attendus tout au long du projet Dofight, depuis son initialisation jusqu'à sa première livraison stable et son évaluation finale.

Il vise à :

- Structurer les productions du projet.
- Identifier les résultats attendus de chaque phase.
- Définir les critères d'acceptation des livrables.
- Identifier les dépendances entre les productions.
- Organiser les revues et validations des jalons.
- Garantir la traçabilité du travail réalisé.
- Faciliter le suivi de l'avancement.
- Préserver les objectifs pédagogiques du projet.

Ce document constitue le registre de référence des livrables du projet.

## 2. Définitions

| Concept | Définition |
|---|---|
| Tâche | Travail à réaliser pour atteindre un objectif |
| Livrable | Production identifiable pouvant faire l'objet d'une vérification et d'une validation |
| Jalon | Point de contrôle permettant de valider une phase du projet |
| Critère d'acceptation | Condition objective permettant de vérifier la conformité d'une production |
| Dépendance | Relation selon laquelle une production dépend d'un autre élément |
| Baseline | État de référence validé et identifiable |
| Version | État identifiable du logiciel destiné à un objectif de réalisation ou de livraison |

Une tâche peut contribuer à plusieurs livrables.

Un livrable peut nécessiter plusieurs tâches.

La réalisation d'une tâche ne garantit pas automatiquement la validation du livrable associé.

## 3. Principes d'organisation

Le projet repose sur une organisation hybride combinant :

- Une structuration stratégique par jalons.
- Une réalisation itérative et incrémentale.
- Une gestion opérationnelle inspirée de Kanban.
- Une priorisation des exigences par la méthode MoSCoW.
- Une démarche de vérification et de validation inspirée du cycle en V.
- Une gestion documentaire versionnée avec Git.

Les livrables sont organisés selon les phases du projet.

Cette organisation s'inspire des principes de la Work Breakdown Structure, ou WBS, en distinguant les productions nécessaires à l'atteinte des objectifs du projet.

Le découpage des livrables ne constitue pas un calendrier strictement séquentiel. Certaines productions peuvent être préparées progressivement ou révisées au cours des phases suivantes.

## 4. Identification des livrables

Chaque livrable possède un identifiant unique respectant le format :

LIV-XXX

Exemples :

- LIV-001 : dépôt Git et organisation initiale.
- LIV-004 : plan des livrables.
- LIV-030 : modèle conceptuel des données.
- LIV-053 : application V1.0.0.

Les identifiants sont permanents.

Ils ne sont pas modifiés lors d'un changement de nom, d'emplacement ou de version du livrable.

Un identifiant abandonné ou remplacé ne doit pas être réutilisé.

## 5. Informations associées aux livrables

Chaque livrable dispose, lorsque pertinent, des informations suivantes :

- Identifiant.
- Intitulé.
- Description.
- Jalon associé.
- Tâches associées.
- Emplacement.
- Responsable.
- Validateur.
- Dépendances.
- Critères d'acceptation.
- Statut.
- Échéance éventuelle.
- Preuves de validation.
- Références Git.

Les informations détaillées peuvent être conservées dans les documents spécialisés afin de limiter les duplications.

Le registre central permet d'identifier et de suivre les productions du projet.

## 6. Catégories de livrables

| Catégorie | Description |
|---|---|
| Management | Documents de pilotage et d'organisation |
| Analyse | Études préalables, besoins et faisabilité |
| Spécification | Exigences, règles métier et cas d'utilisation |
| Modélisation | Modèles conceptuels, logiques et physiques |
| Conception | Architecture, algorithmes et interfaces |
| Logiciel | Code source, prototypes et applications |
| Vérification | Tests, rapports et matrices de traçabilité |
| Exploitation | Infrastructure, déploiement et maintenance |
| Évaluation | Mesures, retours utilisateurs et bilan du projet |

Un même livrable peut relever de plusieurs catégories.

## 7. Cycle de vie des livrables

| Statut | Description |
|---|---|
| À produire | Le livrable est identifié mais sa réalisation n'a pas commencé |
| En cours | Le livrable est en cours de réalisation |
| En revue | Le livrable fait l'objet d'une vérification |
| À réviser | Des modifications sont nécessaires avant validation |
| Validé | Les critères d'acceptation applicables sont satisfaits |
| Remplacé | Le livrable a été remplacé par une autre production |
| Abandonné | Le livrable n'est plus nécessaire au projet |

Un livrable bloqué conserve son statut de réalisation et fait l'objet d'un signalement complémentaire précisant la cause du blocage.

Un livrable validé peut évoluer ultérieurement selon les procédures de gestion des changements.

La validation d'un document définissant une procédure ne signifie pas que toutes les actions prévues par cette procédure sont déjà réalisées.

## 8. Registre central des livrables

### 8.1. G0 — Initialisation et management

Objectif : établir les fondations organisationnelles, méthodologiques et documentaires du projet.

| ID | Livrable | Tâche | Emplacement principal | Statut |
|---|---|---|---|---|
| LIV-001 | Dépôt Git et organisation initiale | G0.01–G0.02 | Racine du dépôt | Validé |
| LIV-002 | README principal | G0.03 | README.md | Validé |
| LIV-003 | Méthodologie de développement | G0.04 | docs/00-management-projet/methodologie.md | Validé |
| LIV-004 | Plan des livrables | G0.05 | docs/00-management-projet/plan-livrables.md | Validé |
| LIV-005 | Gestion des exigences et MoSCoW | G0.06 | docs/00-management-projet/gestion-exigences.md | Validé |
| LIV-006 | Gestion des versions | G0.07 | docs/00-management-projet/gestion-versions.md | Validé |
| LIV-007 | Gestion des changements | G0.08 | docs/00-management-projet/gestion-changements.md | Validé |
| LIV-008 | Registre des risques | G0.09 | docs/00-management-projet/risques/ | Validé |
| LIV-009 | Definition of Ready | G0.10 | docs/00-management-projet/definition-of-ready.md | En revue |
| LIV-010 | Definition of Done | G0.11 | docs/00-management-projet/definition-of-done.md | En revue |
| LIV-011 | Stratégie Git | G0.12 | docs/00-management-projet/strategie-git.md | À produire |
| LIV-012 | Tableau GitHub Projects | G0.13 | GitHub Projects | À produire |
| LIV-013 | Modèles de documents et de tickets | G0.14 | docs/ et .github/ | À produire |
| LIV-014 | Instructions pour les agents IA | G0.15 | AGENTS.md | À produire |

La validation du jalon G0 est réalisée lors de G0.16.

Les documents de gestion des risques, les fiches individuelles et les modèles de revue constituent également des productions associées à ces livrables.

### 8.2. G1 — Étude préalable et faisabilité

Objectif : vérifier la pertinence du projet et identifier les besoins, les contraintes et les conditions de faisabilité.

| ID | Livrable | Tâche | Emplacement principal | Statut |
|---|---|---|---|---|
| LIV-015 | Contexte et problématique | G1.01–G1.02 | docs/01-etude-prealable/ | À produire |
| LIV-016 | Étude de l'existant | G1.03 | docs/01-etude-prealable/etude-existant.md | À produire |
| LIV-017 | Analyse des besoins | G1.04 | docs/01-etude-prealable/analyse-besoins.md | À produire |
| LIV-018 | Étude des contraintes juridiques | G1.05 | docs/01-etude-prealable/contraintes-juridiques.md | À produire |
| LIV-019 | Étude de faisabilité | G1.06 | docs/01-etude-prealable/faisabilite.md | À produire |

La validation du jalon G1 est réalisée lors de G1.07.

### 8.3. G2 — Spécifications fonctionnelles

Objectif : définir précisément le produit, ses comportements, ses contraintes et le périmètre de ses versions.

| ID | Livrable | Tâche | Emplacement principal | Statut |
|---|---|---|---|---|
| LIV-020 | Cahier des charges | G2.01 | docs/02-specifications/cahier-des-charges.md | À produire |
| LIV-021 | Identification des acteurs | G2.02 | docs/02-specifications/acteurs.md | À produire |
| LIV-022 | Registre des exigences fonctionnelles | G2.03 | docs/02-specifications/exigences-fonctionnelles/ | À produire |
| LIV-023 | Registre des exigences non fonctionnelles | G2.04 | docs/02-specifications/exigences-non-fonctionnelles/ | À produire |
| LIV-024 | Registre des règles métier | G2.05 | docs/02-specifications/regles-metier/ | À produire |
| LIV-025 | Cas d'utilisation et diagrammes UML | G2.06 | docs/02-specifications/cas-utilisation/ | À produire |
| LIV-026 | Périmètre des versions | G2.07 | docs/02-specifications/perimetre-versions/ | À produire |

La validation du jalon G2 est réalisée lors de G2.08.

Une baseline fonctionnelle est établie après validation des spécifications.

### 8.4. G3 — Conception technique

Objectif : définir une solution technique cohérente, justifiée, réalisable et vérifiable.

| ID | Livrable | Tâche | Emplacement principal | Statut |
|---|---|---|---|---|
| LIV-027 | Étude comparative des technologies | G3.01 | docs/03-etude-technique/ | À produire |
| LIV-028 | Registre des décisions architecturales | G3.02 | docs/adr/ | À produire |
| LIV-029 | Dictionnaire des données et dépendances fonctionnelles | G3.03–G3.04 | docs/04-base-de-donnees/ | À produire |
| LIV-030 | Modèle conceptuel des données | G3.03 | docs/04-base-de-donnees/MCD.md | À produire |
| LIV-031 | Modèle logique et normalisation | G3.04 | docs/04-base-de-donnees/MLD.md | À produire |
| LIV-032 | Modèle physique des données | G3.04 | docs/04-base-de-donnees/MPD.md | À produire |
| LIV-033 | Architecture logicielle et diagrammes | G3.05 | docs/05-architecture/ | À produire |
| LIV-034 | Types, interfaces et contrats des fonctions | G3.06 | docs/05-architecture/ | À produire |
| LIV-035 | Étude algorithmique | G3.07 | docs/07-algorithmique/ | À produire |
| LIV-036 | Maquettes et design system | G3.08 | docs/06-interface/ | À produire |
| LIV-037 | Stratégie et plan de tests | G3.09 | docs/08-qualite/ | À produire |
| LIV-038 | Conception de la sécurité | G3.09 | docs/09-securite/ | À produire |
| LIV-039 | Matrice de traçabilité initiale | G3.09 | docs/08-qualite/matrice-tracabilite.md | À produire |

La validation du jalon G3 est réalisée lors de G3.10.

Les décisions architecturales peuvent être complétées durant les phases ultérieures.

### 8.5. G4 — Prototype technique

Objectif : vérifier expérimentalement les principales hypothèses techniques du projet.

| ID | Livrable | Tâche | Emplacement principal | Statut |
|---|---|---|---|---|
| LIV-040 | Environnement de développement | G4.01 | Dépôt et fichiers de configuration | À produire |
| LIV-041 | Prototype technique | G4.02 | Code source du prototype | À produire |
| LIV-042 | Rapport de validation des choix techniques | G4.03 | docs/03-etude-technique/ | À produire |

La validation du jalon G4 est réalisée lors de G4.04.

### 8.6. G5 — Développement du MVP

Objectif : réaliser une première version du produit apportant une valeur réelle aux utilisateurs.

| ID | Livrable | Tâche | Emplacement principal | Statut |
|---|---|---|---|---|
| LIV-043 | Application MVP | G5.01 | Code source de l'application | À produire |
| LIV-044 | Suite de tests automatisés | G5.02 | Code source des tests et rapports | À produire |
| LIV-045 | Matrice de traçabilité actualisée | G5.03 | docs/08-qualite/matrice-tracabilite.md | À produire |
| LIV-046 | Rapport de validation du MVP | G5.04 | docs/08-qualite/ | À produire |

La validation du MVP constitue la validation du jalon G5.

Les tests sont développés progressivement avec les fonctionnalités et ne sont pas reportés intégralement à G5.02.

### 8.7. G6 — Bêta et préparation du lancement

Objectif : préparer l'application à une utilisation réelle et vérifier sa capacité à être exploitée.

| ID | Livrable | Tâche | Emplacement principal | Statut |
|---|---|---|---|---|
| LIV-047 | Infrastructure et documentation de déploiement | G6.01 | docs/10-deploiement/ et configuration | À produire |
| LIV-048 | Application bêta | G6.01–G6.04 | Application déployée et référence Git | À produire |
| LIV-049 | Catalogue et bibliothèque initiale | G6.02 | Base de données et sources autorisées | À produire |
| LIV-050 | Rapport des tests utilisateurs | G6.03 | docs/11-evaluation/tests-utilisateurs.md | À produire |
| LIV-051 | Rapport de sécurité et de préparation au lancement | G6.05–G6.06 | docs/09-securite/ et revues | À produire |
| LIV-052 | Documentation utilisateur | G6.06 | Documentation utilisateur à définir | À produire |

La validation du jalon G6 est réalisée lors de G6.06.

### 8.8. G7 — Livraison et bilan

Objectif : publier la première version stable, évaluer les résultats et documenter les enseignements du projet.

| ID | Livrable | Tâche | Emplacement principal | Statut |
|---|---|---|---|---|
| LIV-053 | Application V1.0.0 | G7.01 | Application déployée et GitHub Release | À produire |
| LIV-054 | Rapport de performances et d'évaluation | G7.02 | docs/11-evaluation/ | À produire |
| LIV-055 | Rapport final et perspectives | G7.03–G7.04 | docs/11-evaluation/ | À produire |

La clôture du jalon G7 intervient après validation des dernières productions.

## 9. Synthèse de l'avancement

| Jalon | Nombre de livrables | Validés | En revue | En cours | À produire |
|---|---:|---:|---:|---:|---:|
| G0 | 14 | 8 | 2 | 0 | 4 |
| G1 | 5 | 0 | 0 | 0 | 5 |
| G2 | 7 | 0 | 0 | 0 | 7 |
| G3 | 13 | 0 | 0 | 0 | 13 |
| G4 | 3 | 0 | 0 | 0 | 3 |
| G5 | 4 | 0 | 0 | 0 | 4 |
| G6 | 6 | 0 | 0 | 0 | 6 |
| G7 | 3 | 0 | 0 | 0 | 3 |
| **Total** | **55** | **8** | **2** | **0** | **45** |

Le taux de validation des livrables est calculé selon la relation :

Taux de validation = (Nombre de livrables validés / Nombre total de livrables) × 100

Le suivi confirme 8 livrables validés sur 55, soit environ 14,5 %. La validation antérieure de LIV-009 est signalée dans la note de reprise. La version d’origine était absente des références Git consultées, et la version reconstituée est soumise à une nouvelle revue.

Cet indicateur mesure le nombre de livrables validés et non la proportion réelle de charge de travail réalisée.

La roadmap comporte 59 tâches, dont certaines correspondent à des revues ou à plusieurs actions contribuant à un même livrable.

L'avancement des tâches et celui des livrables constituent donc deux indicateurs distincts.

## 10. Critères d'acceptation des livrables

Les critères suivants définissent les résultats minimaux attendus pour chaque livrable.

Ils complètent la Definition of Done et les critères spécifiques définis dans les documents spécialisés.

### 10.1. G0 — Initialisation et management

#### LIV-001 — Dépôt Git et organisation initiale

- [x] Le dépôt Git est initialisé.
- [x] Le dépôt distant GitHub est accessible.
- [x] La branche principale est identifiée.
- [x] L'organisation documentaire initiale est disponible.
- [x] Les fichiers temporaires et secrets sont exclus selon les conventions initiales.
- [x] Le fonctionnement élémentaire de Git est compris.

#### LIV-002 — README principal

- [x] Le projet est présenté.
- [x] Sa problématique et sa vision sont identifiées.
- [x] Les objectifs fonctionnels et pédagogiques sont décrits.
- [x] L'organisation documentaire est présentée.
- [x] Les choix non encore validés sont identifiés comme tels.

#### LIV-003 — Méthodologie de développement

- [x] Les approches de développement sont comparées.
- [x] La méthodologie hybride retenue est justifiée.
- [x] Les jalons du projet sont définis.
- [x] Le fonctionnement itératif et incrémental est défini.
- [x] Les principes Kanban sont établis.
- [x] Les responsabilités humaines et celles des agents IA sont distinguées.
- [x] Les modalités d'amélioration continue sont définies.

#### LIV-004 — Plan des livrables

- [x] Les conventions d'identification sont définies.
- [x] Les 55 livrables initiaux sont identifiés.
- [x] Les livrables sont associés aux jalons.
- [x] Les critères d'acceptation sont définis.
- [x] Les dépendances principales sont identifiées.
- [x] Les modalités de suivi sont définies.
- [x] Les conditions de validation des jalons sont définies.
- [x] Un modèle de revue est disponible.

#### LIV-005 — Gestion des exigences et MoSCoW

- [x] Les catégories de spécification sont distinguées.
- [x] Les conventions d'identification sont définies.
- [x] L'organisation documentaire des spécifications est définie.
- [x] Les critères de qualité des exigences sont définis.
- [x] La méthode MoSCoW est formalisée.
- [x] Les principes de rédaction des critères d'acceptation sont définis.
- [x] Les statuts de spécification et de réalisation sont distingués.
- [x] Les principes de traçabilité sont établis.
- [x] Les principes de gestion des baselines sont définis.

#### LIV-006 — Gestion des versions

- [x] La convention de versionnement est définie.
- [x] Les principes du Semantic Versioning sont compris.
- [x] Les étapes prototype, alpha, MVP, bêta et RC sont distinguées.
- [x] Les conventions de tags Git sont définies.
- [x] Le processus de livraison est formalisé.
- [x] Les critères de livraison sont définis.
- [x] Le changelog est initialisé.
- [x] Les rôles des environnements sont définis.
- [x] Les principes de migration et de récupération sont établis.

#### LIV-007 — Gestion des changements

- [x] Les types et niveaux de changements sont définis.
- [x] Le processus de traitement des demandes est défini.
- [x] Les dimensions d'analyse d'impact sont identifiées.
- [x] Les modalités de décision sont définies.
- [x] Les principes de maîtrise du périmètre sont établis.
- [x] Les principes de gestion de configuration sont définis.
- [x] Le suivi de la dette technique est défini.
- [x] Une procédure de traitement des urgences est disponible.
- [x] Le modèle et le registre des Change Requests sont disponibles.
- [x] Les principes de traçabilité sont établis.

#### LIV-008 — Registre des risques

- [x] Les catégories de risques sont définies.
- [x] Les conventions d'identification sont définies.
- [x] Les échelles de probabilité et d'impact sont définies.
- [x] Les seuils de criticité sont définis.
- [x] Les stratégies de traitement sont formalisées.
- [x] Les risques initiaux et résiduels sont distingués.
- [x] Les actions préventives et plans de contingence sont identifiés.
- [x] Les indicateurs et fréquences de surveillance sont définis.
- [x] Le registre central est disponible.
- [x] Le modèle de fiche individuelle est disponible.
- [x] Les 18 risques initiaux sont documentés.
- [x] Les responsabilités et modalités d'acceptation sont définies.

#### LIV-009 — Definition of Ready

Les cases attestent la revue du contenu sur la branche de travail. La validation du livrable reste à confirmer après intégration.

- [x] Les objectifs de la DoR sont définis.
- [x] DoR, DoD et critères d'acceptation sont distingués.
- [x] Le processus de Backlog Refinement est défini.
- [x] Les User Stories et les principes INVEST sont documentés.
- [x] Les conventions de découpage des tâches sont définies.
- [x] Les principes d'estimation sont définis.
- [x] Les critères communs de préparation sont disponibles.
- [x] Les critères spécifiques par type de tâche sont disponibles.
- [x] Les modalités de passage à l'état Ready sont définies.
- [x] Les conditions de préparation des agents IA sont définies.
- [x] Les exceptions et principes de traçabilité sont établis.

#### LIV-010 — Definition of Done

Les cases attestent la revue du contenu sur la branche de travail. La décision humaine de fusion et les contrôles post-intégration restent à consigner.

- [x] Les objectifs de la DoD sont définis.
- [x] DoR, DoD, critères d'acceptation et Release Checklist sont distingués.
- [x] Les principes de qualité logicielle sont définis.
- [x] Les critères communs avant et après fusion sont disponibles.
- [x] Les critères spécifiques par type de tâche sont disponibles.
- [x] Les principes de vérification et de non-régression sont définis.
- [x] Les principes d'analyse statique et d'intégration continue sont établis.
- [x] Les modalités de revue des modifications sont définies.
- [x] Les critères de validation pédagogique sont définis.
- [x] Les responsabilités et restrictions des agents IA sont définies.
- [x] Les exigences documentaires et de traçabilité sont définies.
- [x] Les modalités de traitement des exceptions sont définies.
- [x] Les conditions de fusion et de clôture sont définies.

#### LIV-011 — Stratégie Git

- [ ] Les stratégies de gestion de branches sont comparées.
- [ ] La stratégie retenue est justifiée.
- [ ] Les conventions de nommage des branches sont définies.
- [ ] Les conventions de messages de commit sont définies.
- [ ] Le processus de Pull Request est défini.
- [ ] Les modalités de fusion sont définies.
- [ ] Les règles de protection de la branche principale sont définies.
- [ ] Les procédures de résolution des conflits sont établies.
- [ ] Les conventions de tags sont cohérentes avec la gestion des versions.
- [ ] Les restrictions Git applicables aux agents IA sont définies.

#### LIV-012 — Tableau GitHub Projects

- [ ] Le tableau de suivi est disponible.
- [ ] Les états Kanban sont configurés.
- [ ] Les champs de suivi nécessaires sont identifiés.
- [ ] Les priorités, catégories et estimations peuvent être renseignées.
- [ ] Les modalités de suivi des tâches bloquées sont définies.
- [ ] Les liens avec les issues et jalons sont établis.
- [ ] Les limites WIP et règles de transition sont documentées.
- [ ] Le tableau est utilisable pour piloter le travail quotidien.

#### LIV-013 — Modèles de documents et de tickets

- [ ] Les modèles de spécifications sont disponibles.
- [ ] Les modèles d'exigences fonctionnelles et non fonctionnelles sont disponibles.
- [ ] Les modèles de règles métier et de cas d'utilisation sont disponibles.
- [ ] Le modèle de périmètre de version est disponible.
- [ ] Les modèles ADR et journal de développement sont disponibles.
- [ ] Les modèles de risques, changements et revues sont disponibles.
- [ ] Les modèles de tickets GitHub sont disponibles.
- [ ] Le modèle de Pull Request est disponible.
- [ ] Les modèles sont cohérents avec les conventions d'identification, la DoR et la DoD.

#### LIV-014 — Instructions pour les agents IA

- [ ] Les objectifs pédagogiques sont explicités.
- [ ] Les responsabilités humaines et celles des agents sont définies.
- [ ] Les règles de préparation des tâches sont définies.
- [ ] Les restrictions relatives au périmètre sont définies.
- [ ] Les conventions documentaires et techniques applicables sont référencées.
- [ ] Les obligations de test et de revue sont définies.
- [ ] Les restrictions Git sont définies.
- [ ] Les règles de gestion des ambiguïtés et changements sont définies.
- [ ] Les exigences de compréhension et de validation humaine sont établies.
- [ ] Les instructions sont accessibles depuis AGENTS.md.

### 10.2. G1 — Étude préalable et faisabilité

#### LIV-015 — Contexte et problématique

- [ ] Le contexte du jeu et de sa communauté est présenté.
- [ ] L'origine du projet est expliquée.
- [ ] La problématique est formulée clairement.
- [ ] Les difficultés rencontrées par les joueurs sont identifiées.
- [ ] Les hypothèses sont distinguées des faits établis.
- [ ] La proposition de valeur du projet est définie.

#### LIV-016 — Étude de l'existant

- [ ] Les solutions communautaires pertinentes sont recensées.
- [ ] Les critères de comparaison sont définis.
- [ ] Les fonctionnalités et limites des solutions sont analysées.
- [ ] Les sources et dates de consultation sont renseignées.
- [ ] Les possibilités de différenciation de Dofight sont identifiées.
- [ ] Les conclusions sont justifiées.

#### LIV-017 — Analyse des besoins

- [ ] Les publics concernés sont identifiés.
- [ ] Les besoins sont recueillis et analysés.
- [ ] Les méthodes de recueil sont documentées.
- [ ] Les besoins disposent d'identifiants uniques.
- [ ] Les motivations, contraintes et attentes sont distinguées.
- [ ] Les besoins prioritaires sont identifiés.
- [ ] Les limites et biais de l'étude sont explicités.

#### LIV-018 — Étude des contraintes juridiques

- [ ] Les conditions d'utilisation applicables sont étudiées.
- [ ] Les droits relatifs aux données, images et contenus sont examinés.
- [ ] Les conditions d'utilisation des vidéos externes sont étudiées.
- [ ] Les obligations relatives aux données personnelles sont identifiées.
- [ ] Les sources officielles et dates de consultation sont renseignées.
- [ ] Les pratiques autorisées, interdites ou incertaines sont distinguées.
- [ ] Les risques juridiques sont actualisés.
- [ ] Les incertitudes bloquantes font l'objet d'actions de clarification.

#### LIV-019 — Étude de faisabilité

- [ ] La faisabilité technique est analysée.
- [ ] La faisabilité financière est analysée.
- [ ] La disponibilité et les compétences nécessaires sont évaluées.
- [ ] Les dépendances externes sont identifiées.
- [ ] Les principaux coûts et risques sont estimés.
- [ ] Les hypothèses de faisabilité sont documentées.
- [ ] Une recommandation de poursuite, adaptation ou suspension est formulée.

### 10.3. G2 — Spécifications fonctionnelles

#### LIV-020 — Cahier des charges

- [ ] Le contexte et les objectifs sont définis.
- [ ] Le périmètre fonctionnel est identifié.
- [ ] Les publics et besoins principaux sont présentés.
- [ ] Les contraintes techniques, financières et juridiques sont référencées.
- [ ] Les résultats attendus sont définis.
- [ ] Les critères généraux de réussite sont identifiés.
- [ ] La cohérence avec l'étude préalable est vérifiée.

#### LIV-021 — Identification des acteurs

- [ ] Les acteurs humains et systèmes externes pertinents sont identifiés.
- [ ] Chaque acteur possède un identifiant.
- [ ] Les responsabilités et objectifs des acteurs sont décrits.
- [ ] Les permissions et interactions principales sont identifiées.
- [ ] Les distinctions entre rôles sont cohérentes.

#### LIV-022 — Registre des exigences fonctionnelles

- [ ] Chaque exigence possède un identifiant unique.
- [ ] Les exigences sont atomiques et non ambiguës.
- [ ] Leur origine et justification sont renseignées.
- [ ] Les acteurs et dépendances sont identifiés.
- [ ] Les critères d'acceptation sont vérifiables.
- [ ] Les règles métier associées sont référencées.
- [ ] Les exigences sont cohérentes avec les besoins.
- [ ] Les priorités sont définies dans les périmètres des versions.

#### LIV-023 — Registre des exigences non fonctionnelles

- [ ] Les catégories pertinentes sont couvertes.
- [ ] Les exigences possèdent des identifiants uniques.
- [ ] Les seuils mesurables sont définis lorsque pertinent.
- [ ] Les conditions de mesure sont précisées.
- [ ] Les méthodes de vérification sont identifiées.
- [ ] Les objectifs de qualité sont réalistes et justifiés.
- [ ] Les contraintes de sécurité, confidentialité et accessibilité sont prises en compte.

#### LIV-024 — Registre des règles métier

- [ ] Les règles métier possèdent des identifiants uniques.
- [ ] Les contraintes du domaine sont exprimées clairement.
- [ ] Les conditions d'application sont définies.
- [ ] Les exceptions sont identifiées.
- [ ] Les règles sont cohérentes entre elles.
- [ ] Les exigences concernées sont référencées.
- [ ] Les modalités de vérification sont définies.

#### LIV-025 — Cas d'utilisation et diagrammes UML

- [ ] Les cas d'utilisation possèdent des identifiants uniques.
- [ ] Les acteurs et objectifs sont définis.
- [ ] Les préconditions et postconditions sont décrites.
- [ ] Les scénarios nominaux sont décrits.
- [ ] Les scénarios alternatifs et d'erreur sont identifiés.
- [ ] Les exigences et règles métier sont référencées.
- [ ] Les diagrammes UML sont cohérents avec les descriptions.

#### LIV-026 — Périmètre des versions

- [ ] Les objectifs des versions sont définis.
- [ ] Le périmètre du prototype est identifié.
- [ ] Le périmètre du MVP est identifié.
- [ ] Le périmètre de la bêta et de la V1.0 est identifié.
- [ ] Les priorités MoSCoW sont définies pour chaque version.
- [ ] Les exclusions significatives sont documentées.
- [ ] Les dépendances et risques sont pris en compte.
- [ ] Les critères de livraison sont définis.
- [ ] Le périmètre est compatible avec les ressources disponibles.

### 10.4. G3 — Conception technique

#### LIV-027 — Étude comparative des technologies

- [ ] Les besoins techniques et contraintes sont identifiés.
- [ ] Les technologies pertinentes sont recensées.
- [ ] Les critères de comparaison sont définis.
- [ ] Les avantages, inconvénients et compromis sont analysés.
- [ ] Les coûts, quotas et dépendances sont étudiés.
- [ ] Les sources et expérimentations sont documentées.
- [ ] Une recommandation technique argumentée est formulée.

#### LIV-028 — Registre des décisions architecturales

- [ ] Le registre ADR est disponible.
- [ ] Les décisions significatives possèdent des identifiants.
- [ ] Le contexte et les contraintes de chaque décision sont documentés.
- [ ] Les alternatives sont étudiées.
- [ ] La solution retenue est justifiée.
- [ ] Les conséquences et compromis sont identifiés.
- [ ] Les décisions remplacées restent accessibles.

#### LIV-029 — Dictionnaire des données et dépendances fonctionnelles

- [ ] Les données nécessaires au produit sont recensées.
- [ ] Leur signification métier est définie.
- [ ] Leurs domaines et contraintes sont identifiés.
- [ ] Les données obligatoires et facultatives sont distinguées.
- [ ] Les dépendances fonctionnelles pertinentes sont identifiées.
- [ ] Les contraintes de confidentialité sont prises en compte.
- [ ] La cohérence avec les règles métier est vérifiée.

#### LIV-030 — Modèle conceptuel des données

- [ ] Les entités du domaine sont identifiées.
- [ ] Les attributs et identifiants sont définis.
- [ ] Les associations sont définies.
- [ ] Les cardinalités minimales et maximales sont justifiées.
- [ ] Les règles métier sont représentées ou référencées.
- [ ] Le diagramme conceptuel est disponible.
- [ ] Le modèle reste indépendant des choix physiques du SGBD.

#### LIV-031 — Modèle logique et normalisation

- [ ] Le modèle conceptuel est traduit en modèle logique.
- [ ] Les relations et attributs sont définis.
- [ ] Les clés primaires et étrangères sont identifiées.
- [ ] Les dépendances fonctionnelles sont examinées.
- [ ] Les formes normales pertinentes sont vérifiées.
- [ ] Les éventuelles dénormalisations sont justifiées.
- [ ] La cohérence avec le modèle conceptuel est vérifiée.

#### LIV-032 — Modèle physique des données

- [ ] Les types physiques sont définis.
- [ ] Les tables et contraintes sont définies.
- [ ] Les contraintes d'intégrité sont documentées.
- [ ] Les stratégies d'indexation sont justifiées.
- [ ] Les requêtes principales sont prises en compte.
- [ ] Les scripts de création et migrations nécessaires sont préparés.
- [ ] La cohérence avec le modèle logique est vérifiée.

#### LIV-033 — Architecture logicielle et diagrammes

- [ ] L'architecture globale est définie.
- [ ] Les responsabilités des composants sont identifiées.
- [ ] Les couches et modules sont définis.
- [ ] Les règles de dépendance sont explicites.
- [ ] Les flux de données sont documentés.
- [ ] Les diagrammes C4 et UML pertinents sont disponibles.
- [ ] Les choix architecturaux sont justifiés.
- [ ] Les risques techniques et exigences non fonctionnelles sont pris en compte.

#### LIV-034 — Types, interfaces et contrats des fonctions

- [ ] Les types métier significatifs sont identifiés.
- [ ] Les interfaces entre composants sont définies.
- [ ] Les contrats des fonctions importantes sont documentés.
- [ ] Les entrées et sorties sont définies.
- [ ] Les préconditions et postconditions sont précisées.
- [ ] Les effets de bord et erreurs sont identifiés.
- [ ] Les complexités pertinentes sont documentées.
- [ ] La cohérence avec l'architecture et les règles métier est vérifiée.

#### LIV-035 — Étude algorithmique

- [ ] Les problèmes algorithmiques prioritaires sont identifiés.
- [ ] Les entrées, sorties et contraintes sont formalisées.
- [ ] Les solutions alternatives sont comparées.
- [ ] Les algorithmes retenus sont justifiés.
- [ ] Le pseudocode ou une description formelle est disponible.
- [ ] La correction est argumentée lorsque pertinent.
- [ ] Les complexités temporelles et spatiales sont analysées.
- [ ] Les expérimentations et limites sont documentées.

#### LIV-036 — Maquettes et design system

- [ ] L'arborescence des pages est définie.
- [ ] Les parcours utilisateurs sont identifiés.
- [ ] Les maquettes des pages principales sont disponibles.
- [ ] Les conventions visuelles sont définies.
- [ ] Les composants d'interface réutilisables sont identifiés.
- [ ] Les contraintes responsive sont prises en compte.
- [ ] Les exigences d'accessibilité sont prises en compte.
- [ ] Les maquettes sont cohérentes avec les spécifications.

#### LIV-037 — Stratégie et plan de tests

- [ ] Les objectifs de vérification sont définis.
- [ ] Les niveaux et types de tests sont identifiés.
- [ ] Les scénarios nominaux, alternatifs et limites sont couverts.
- [ ] Les tests de non-régression sont prévus.
- [ ] Les exigences critiques disposent de vérifications adaptées.
- [ ] Les données et environnements de test sont définis.
- [ ] Les objectifs de couverture et leurs périmètres sont définis.
- [ ] Les modalités d'automatisation sont définies.
- [ ] Les critères de réussite sont documentés.

#### LIV-038 — Conception de la sécurité

- [ ] Les actifs à protéger sont identifiés.
- [ ] Les menaces et risques principaux sont analysés.
- [ ] Les principes d'authentification sont définis.
- [ ] Les autorisations sont définies.
- [ ] Les contrôles de validation des données sont prévus.
- [ ] Les principes de gestion des secrets sont définis.
- [ ] Les contraintes de confidentialité sont prises en compte.
- [ ] Les mécanismes de modération et de prévention des abus sont définis.
- [ ] Les vérifications de sécurité nécessaires sont identifiées.

#### LIV-039 — Matrice de traçabilité initiale

- [ ] Les besoins sont reliés aux exigences.
- [ ] Les exigences sont reliées aux règles métier pertinentes.
- [ ] Les cas d'utilisation sont référencés.
- [ ] Les éléments de conception associés sont identifiés.
- [ ] Les vérifications prévues sont identifiées.
- [ ] Les exigences sans couverture sont repérées.
- [ ] Les références sont cohérentes et exploitables.

### 10.5. G4 — Prototype technique

#### LIV-040 — Environnement de développement

- [ ] Les technologies retenues sont installées ou configurées.
- [ ] L'installation est reproductible.
- [ ] Les dépendances sont identifiées et versionnées.
- [ ] La configuration locale est documentée.
- [ ] Les secrets sont séparés du code source.
- [ ] Les outils de formatage et d'analyse applicables sont configurés.
- [ ] Les premiers mécanismes de test et d'intégration continue sont disponibles.
- [ ] Le démarrage de l'environnement est vérifié.

#### LIV-041 — Prototype technique

- [ ] Les hypothèses techniques à vérifier sont identifiées.
- [ ] Le prototype couvre les expérimentations prioritaires.
- [ ] Les interactions essentielles entre composants sont vérifiées.
- [ ] Les résultats sont reproductibles.
- [ ] Les difficultés et limitations sont documentées.
- [ ] Les données expérimentales sont identifiées comme telles.
- [ ] Le code expérimental est distingué du code destiné à la production.

#### LIV-042 — Rapport de validation des choix techniques

- [ ] Les expérimentations réalisées sont décrites.
- [ ] Les résultats sont comparés aux objectifs initiaux.
- [ ] Les hypothèses confirmées et infirmées sont identifiées.
- [ ] Les limitations sont documentées.
- [ ] Les risques résiduels sont réévalués.
- [ ] Les décisions architecturales concernées sont actualisées.
- [ ] Une décision de poursuite ou de révision est formulée.

### 10.6. G5 — Développement du MVP

#### LIV-043 — Application MVP

- [ ] Toutes les exigences Must have du MVP sont implémentées.
- [ ] Les règles métier applicables sont respectées.
- [ ] Les parcours essentiels sont fonctionnels.
- [ ] Les contraintes d'intégrité sont respectées.
- [ ] Les exigences de sécurité applicables sont satisfaites.
- [ ] Les contrôles qualité bloquants sont réussis.
- [ ] Les composants significatifs sont compris et documentés.
- [ ] Aucun défaut critique connu ne compromet la validation.
- [ ] La version du MVP est identifiable dans Git.

#### LIV-044 — Suite de tests automatisés

- [ ] Les tests unitaires pertinents sont disponibles.
- [ ] Les tests d'intégration pertinents sont disponibles.
- [ ] Les parcours essentiels disposent de tests adaptés.
- [ ] Les règles métier critiques sont vérifiées.
- [ ] Les permissions et contraintes d'intégrité sont vérifiées.
- [ ] Les tests de non-régression nécessaires sont disponibles.
- [ ] Les tests sont reproductibles.
- [ ] Les contrôles bloquants sont intégrés à la CI.
- [ ] Les résultats et limites de couverture sont documentés.

#### LIV-045 — Matrice de traçabilité actualisée

- [ ] Les exigences du MVP sont reliées aux implémentations.
- [ ] Les tests associés sont identifiés.
- [ ] Les résultats de vérification sont disponibles.
- [ ] Les exigences non satisfaites sont identifiées.
- [ ] Les exigences Must disposent de preuves de conformité.
- [ ] Les références obsolètes sont corrigées.
- [ ] La cohérence avec le périmètre du MVP est vérifiée.

#### LIV-046 — Rapport de validation du MVP

- [ ] Le périmètre effectivement réalisé est présenté.
- [ ] Les résultats des tests sont synthétisés.
- [ ] La satisfaction des exigences Must est vérifiée.
- [ ] Les anomalies et limitations restantes sont identifiées.
- [ ] Les risques résiduels sont examinés.
- [ ] La version évaluée est identifiée.
- [ ] Une décision de validation ou de révision est documentée.

### 10.7. G6 — Bêta et préparation du lancement

#### LIV-047 — Infrastructure et documentation de déploiement

- [ ] L'architecture de déploiement est documentée.
- [ ] Les environnements sont définis.
- [ ] La configuration est reproductible.
- [ ] Les secrets sont protégés.
- [ ] Les coûts et limites d'utilisation sont maîtrisés.
- [ ] Les mécanismes de sauvegarde sont configurés lorsque nécessaires.
- [ ] Les procédures de récupération sont testées.
- [ ] La surveillance et les alertes essentielles sont disponibles.
- [ ] Les modalités de maintenance sont documentées.

#### LIV-048 — Application bêta

- [ ] La version bêta est identifiable.
- [ ] Le périmètre prévu est disponible.
- [ ] Les parcours essentiels sont accessibles aux testeurs.
- [ ] Les contrôles préalables de sécurité sont satisfaits.
- [ ] Les anomalies connues sont documentées.
- [ ] Les retours des testeurs peuvent être recueillis.
- [ ] Les problèmes bloquants identifiés sont corrigés avant validation finale.

#### LIV-049 — Catalogue et bibliothèque initiale

- [ ] Le catalogue initial des combats est disponible.
- [ ] Les sources des données sont identifiées.
- [ ] Les conditions d'utilisation des contenus sont respectées.
- [ ] Les publications initiales sont suffisamment documentées.
- [ ] Les données fictives éventuelles sont clairement identifiées.
- [ ] La cohérence et l'intégrité des données sont vérifiées.
- [ ] Les versions du jeu associées aux contenus sont renseignées lorsque disponibles.
- [ ] Les objectifs de couverture initiale du catalogue sont évalués.

#### LIV-050 — Rapport des tests utilisateurs

- [ ] Les objectifs des tests sont définis.
- [ ] Les profils des participants sont décrits sans données personnelles inutiles.
- [ ] Les scénarios testés sont identifiés.
- [ ] Les observations et retours sont documentés.
- [ ] Les difficultés rencontrées sont analysées.
- [ ] Les problèmes sont priorisés.
- [ ] Les limites et biais de l'évaluation sont explicités.
- [ ] Les actions correctives sont identifiées.

#### LIV-051 — Rapport de sécurité et de préparation au lancement

- [ ] Les contrôles de sécurité prévus sont réalisés.
- [ ] Les autorisations et permissions sont vérifiées.
- [ ] Les risques critiques sont examinés.
- [ ] Les obligations juridiques applicables sont prises en compte.
- [ ] Les procédures de sauvegarde et de récupération sont vérifiées.
- [ ] Les anomalies bloquantes sont traitées.
- [ ] Les risques résiduels sont explicitement évalués.
- [ ] Une décision d'autorisation ou de suspension du lancement est documentée.

#### LIV-052 — Documentation utilisateur

- [ ] Les fonctionnalités principales sont expliquées.
- [ ] Les parcours de consultation et publication sont documentés.
- [ ] Les règles de contribution sont disponibles.
- [ ] Les mécanismes de signalement sont expliqués.
- [ ] Les limitations importantes sont documentées.
- [ ] Les informations relatives à la confidentialité sont accessibles lorsque nécessaires.
- [ ] La documentation correspond à la version destinée au lancement.

### 10.8. G7 — Livraison et bilan

#### LIV-053 — Application V1.0.0

- [ ] Les critères de livraison de la V1.0.0 sont satisfaits.
- [ ] Les exigences Must de la version sont vérifiées.
- [ ] Les contrôles qualité et sécurité bloquants sont réussis.
- [ ] Le changelog est actualisé.
- [ ] Le tag Git de la version est disponible.
- [ ] La GitHub Release est disponible.
- [ ] Le déploiement est réalisé et vérifié.
- [ ] Les procédures de récupération sont disponibles.
- [ ] La livraison est explicitement autorisée.

#### LIV-054 — Rapport de performances et d'évaluation

- [ ] Les conditions de mesure sont documentées.
- [ ] Les performances sont mesurées.
- [ ] Les résultats sont comparés aux exigences non fonctionnelles.
- [ ] Les indicateurs d'utilisation disponibles sont analysés.
- [ ] Les retours utilisateurs sont synthétisés.
- [ ] Les limites des mesures sont précisées.
- [ ] Les axes d'amélioration sont identifiés.

#### LIV-055 — Rapport final et perspectives

- [ ] Le contexte et les objectifs initiaux sont rappelés.
- [ ] La méthodologie et les principales décisions sont présentées.
- [ ] Les résultats fonctionnels et techniques sont évalués.
- [ ] Les connaissances et compétences acquises sont identifiées.
- [ ] Les contributions humaines et celles de l'IA sont distinguées.
- [ ] Les difficultés et limites du projet sont analysées.
- [ ] Les risques restant ouverts sont identifiés.
- [ ] Les perspectives d'évolution sont définies.
- [ ] Un bilan critique du projet est formulé.

## 11. Dépendances principales

Les dépendances suivantes constituent une première identification des relations entre les livrables.

Elles seront précisées durant la préparation des tâches.

### 11.1. Management

| Livrable | Dépendances principales |
|---|---|
| LIV-002 | LIV-001 |
| LIV-003 | LIV-002 |
| LIV-004 | LIV-003 |
| LIV-005 | LIV-003, LIV-004 |
| LIV-006 | LIV-003, LIV-005 |
| LIV-007 | LIV-005, LIV-006 |
| LIV-008 | LIV-003, LIV-007 |
| LIV-009 | LIV-005, LIV-007, LIV-008 |
| LIV-010 | LIV-005, LIV-006, LIV-008, LIV-009 |
| LIV-011 | LIV-006, LIV-007, LIV-009, LIV-010 |
| LIV-012 | LIV-003, LIV-009, LIV-010, LIV-011 |
| LIV-013 | LIV-005, LIV-007, LIV-008, LIV-009, LIV-010, LIV-011, LIV-012 |
| LIV-014 | LIV-003, LIV-005, LIV-007, LIV-009, LIV-010, LIV-011, LIV-013 |

### 11.2. Étude et spécifications

| Livrable | Dépendances principales |
|---|---|
| LIV-016 | LIV-015 |
| LIV-017 | LIV-015, LIV-016 |
| LIV-018 | LIV-015 |
| LIV-019 | LIV-016, LIV-017, LIV-018 |
| LIV-020 | LIV-015, LIV-017, LIV-018, LIV-019 |
| LIV-021 | LIV-017, LIV-020 |
| LIV-022 | LIV-005, LIV-017, LIV-020, LIV-021 |
| LIV-023 | LIV-005, LIV-018, LIV-019, LIV-020 |
| LIV-024 | LIV-020, LIV-021, LIV-022 |
| LIV-025 | LIV-021, LIV-022, LIV-024 |
| LIV-026 | LIV-005, LIV-006, LIV-022, LIV-023, LIV-024 |

### 11.3. Conception

| Livrable | Dépendances principales |
|---|---|
| LIV-027 | LIV-018, LIV-019, LIV-022, LIV-023, LIV-026 |
| LIV-028 | LIV-027 |
| LIV-029 | LIV-022, LIV-024 |
| LIV-030 | LIV-029, LIV-024 |
| LIV-031 | LIV-029, LIV-030 |
| LIV-032 | LIV-027, LIV-028, LIV-031 |
| LIV-033 | LIV-022, LIV-023, LIV-025, LIV-028, LIV-032 |
| LIV-034 | LIV-024, LIV-031, LIV-033 |
| LIV-035 | LIV-022, LIV-023, LIV-029, LIV-033 |
| LIV-036 | LIV-021, LIV-022, LIV-023, LIV-025 |
| LIV-037 | LIV-010, LIV-022, LIV-023, LIV-024, LIV-025, LIV-033 |
| LIV-038 | LIV-008, LIV-018, LIV-023, LIV-024, LIV-033 |
| LIV-039 | LIV-017, LIV-022, LIV-023, LIV-024, LIV-025, LIV-033, LIV-037, LIV-038 |

### 11.4. Réalisation, livraison et évaluation

| Livrable | Dépendances principales |
|---|---|
| LIV-040 | LIV-011, LIV-014, LIV-027, LIV-028, LIV-033, LIV-037 |
| LIV-041 | LIV-026, LIV-032, LIV-033, LIV-040 |
| LIV-042 | LIV-041 |
| LIV-043 | LIV-026, LIV-032, LIV-033, LIV-034, LIV-035, LIV-036, LIV-038, LIV-042 |
| LIV-044 | LIV-037, LIV-038, LIV-040, LIV-043 |
| LIV-045 | LIV-039, LIV-043, LIV-044 |
| LIV-046 | LIV-043, LIV-044, LIV-045 |
| LIV-047 | LIV-006, LIV-032, LIV-038, LIV-046 |
| LIV-048 | LIV-046, LIV-047 |
| LIV-049 | LIV-018, LIV-024, LIV-032, LIV-048 |
| LIV-050 | LIV-036, LIV-048, LIV-049 |
| LIV-051 | LIV-038, LIV-044, LIV-047, LIV-048, LIV-050 |
| LIV-052 | LIV-025, LIV-048, LIV-050 |
| LIV-053 | LIV-006, LIV-026, LIV-047, LIV-048, LIV-049, LIV-051, LIV-052 |
| LIV-054 | LIV-023, LIV-050, LIV-053 |
| LIV-055 | LIV-053, LIV-054 |

Ces dépendances ne constituent pas systématiquement des interdictions de commencer une activité avant la validation complète de ses prérequis.

Elles indiquent principalement les éléments nécessaires à la cohérence et à la validation finale des productions.

Les travaux exploratoires et les réalisations progressives restent possibles.

Les dépendances effectivement bloquantes sont identifiées lors de la préparation des tâches selon la Definition of Ready.

## 12. Organisation des jalons

| Jalon | Intitulé | Livrables associés | Objectif de validation |
|---|---|---|---|
| G0 | Initialisation et management | LIV-001 à LIV-014 | Organisation du projet établie |
| G1 | Étude préalable et faisabilité | LIV-015 à LIV-019 | Pertinence et faisabilité évaluées |
| G2 | Spécifications fonctionnelles | LIV-020 à LIV-026 | Produit et périmètre définis |
| G3 | Conception technique | LIV-027 à LIV-039 | Solution technique conçue et justifiée |
| G4 | Prototype technique | LIV-040 à LIV-042 | Hypothèses techniques vérifiées |
| G5 | Développement du MVP | LIV-043 à LIV-046 | Produit minimal fonctionnel validé |
| G6 | Bêta et préparation du lancement | LIV-047 à LIV-052 | Produit prêt à être livré |
| G7 | Livraison et bilan | LIV-053 à LIV-055 | Version stable livrée et projet évalué |

## 13. Conditions de validation des jalons

### 13.1. Validation de G0

- Les livrables de management sont disponibles et validés.
- Le dépôt et l'organisation documentaire sont opérationnels.
- La méthodologie est définie et comprise.
- Les règles de gestion des exigences, versions, changements et risques sont établies.
- La Definition of Ready et la Definition of Done sont définies.
- La stratégie Git est formalisée.
- Le tableau de suivi est disponible.
- Les modèles documentaires et instructions IA sont disponibles.
- Le responsable du projet autorise le passage à G1.

### 13.2. Validation de G1

- La problématique est clairement identifiée.
- L'étude de l'existant justifie la pertinence du projet.
- Les besoins principaux sont identifiés.
- Les contraintes juridiques sont examinées.
- La faisabilité est évaluée.
- Les incertitudes bloquantes sont traitées ou conduisent à une adaptation du périmètre.
- Les risques sont actualisés.
- La poursuite du projet est justifiée.

### 13.3. Validation de G2

- Le cahier des charges est validé.
- Les acteurs sont identifiés.
- Les exigences et règles métier sont cohérentes.
- Les critères d'acceptation sont définis.
- Les cas d'utilisation sont disponibles.
- Le périmètre du MVP est défini et priorisé.
- Les exigences indispensables sont réalisables.
- Une baseline fonctionnelle est identifiée.

### 13.4. Validation de G3

- Les choix technologiques sont justifiés.
- Les décisions architecturales importantes sont documentées.
- Les modèles de données sont cohérents.
- L'architecture et les contrats sont définis au niveau nécessaire.
- Les algorithmes prioritaires sont étudiés.
- Les maquettes principales sont disponibles.
- Les stratégies de tests et de sécurité sont définies.
- La matrice de traçabilité initiale est disponible.
- Les hypothèses restant à vérifier dans le prototype sont identifiées.

### 13.5. Validation de G4

- L'environnement de développement est opérationnel.
- Le prototype répond aux objectifs expérimentaux.
- Les hypothèses techniques critiques sont vérifiées.
- Les résultats et limitations sont documentés.
- Les décisions techniques sont confirmées ou révisées.
- Les risques résiduels sont examinés.
- Le développement du MVP peut être engagé.

### 13.6. Validation de G5

- Toutes les exigences Must have du MVP sont satisfaites et vérifiées.
- Les règles métier applicables sont respectées.
- Les tests bloquants réussissent.
- La traçabilité est actualisée.
- Aucun défaut critique connu ne compromet le MVP.
- Les productions significatives sont comprises.
- La version évaluée est identifiable.
- Le rapport de validation est disponible.

### 13.7. Validation de G6

- L'application bêta a été évaluée auprès des utilisateurs.
- Les anomalies bloquantes sont corrigées.
- Le catalogue et la bibliothèque initiale sont disponibles.
- L'infrastructure est opérationnelle.
- Les contrôles de sécurité sont satisfaits.
- Les procédures de sauvegarde et de récupération nécessaires sont vérifiées.
- La documentation utilisateur est disponible.
- Les critères de préparation au lancement sont satisfaits.
- La livraison stable est explicitement autorisée.

### 13.8. Validation de G7

- La V1.0.0 est publiée et identifiable.
- Le déploiement est vérifié.
- Les objectifs de la version sont évalués.
- Les performances et retours disponibles sont analysés.
- Le bilan technique et pédagogique est documenté.
- Les limites et risques résiduels sont identifiés.
- Les perspectives sont définies.
- La clôture de la phase de livraison initiale est validée.

## 14. Revues de jalons

Chaque jalon fait l'objet d'une revue formelle.

Les revues sont conservées dans le dossier revues/.

Le modèle de revue est disponible dans [revues/TEMPLATE.md](revues/TEMPLATE.md).

Le registre des revues est disponible dans [revues/README.md](revues/README.md).

### 14.1. Contenu d'une revue

Une revue comprend notamment :

- L'identification du jalon.
- La date de revue.
- Les objectifs de la phase.
- La liste des livrables concernés.
- Le statut des livrables.
- Les preuves de validation.
- Les anomalies et limitations.
- Les risques résiduels.
- Le bilan de la phase.
- La décision de validation.
- Les éventuelles conditions complémentaires.
- La référence Git de l'état évalué.

### 14.2. Décisions possibles

| Décision | Signification |
|---|---|
| Go | Le jalon est validé et la phase suivante peut être engagée |
| Conditional Go | La progression est autorisée sous réserve de conditions explicites |
| No Go | Le jalon n'est pas validé et des actions complémentaires sont nécessaires |

Une décision Conditional Go doit préciser :

- Les conditions restant à satisfaire.
- Les responsables des actions.
- Les échéances ou déclencheurs.
- Les activités autorisées.
- Les activités restant bloquées.
- Les modalités de vérification.

Une validation conditionnelle ne permet pas de contourner une obligation légale, une exigence indispensable ou un contrôle critique de sécurité.

Un jalon conditionnellement accepté n'est considéré comme entièrement validé qu'après satisfaction des conditions restantes.

## 15. Planification des livrables

La planification tient compte :

- Des dépendances.
- Des priorités.
- De la disponibilité du responsable.
- De la complexité des travaux.
- Des risques.
- Des objectifs pédagogiques.
- Des contraintes financières et techniques.

Les échéances sont définies progressivement.

Les livrables dont le contenu dépend de décisions ultérieures ne nécessitent pas une estimation détaillée prématurée.

Les estimations sont réévaluées lorsque de nouvelles informations deviennent disponibles.

La préparation des tâches suit les principes de la Definition of Ready.

La validation des productions suit les principes de la Definition of Done.

La priorisation MoSCoW est principalement appliquée aux exigences et aux périmètres des versions.

Un livrable peut également disposer d'une priorité de planification lorsque cela présente un intérêt opérationnel.

## 16. Suivi et indicateurs

Les indicateurs suivants peuvent être utilisés pour suivre les livrables.

| Indicateur | Méthode de calcul |
|---|---|
| Taux de validation des livrables | Livrables validés / livrables actifs |
| Taux de validation d'un jalon | Livrables validés du jalon / livrables actifs du jalon |
| Taux d'avancement des tâches | Tâches validées / tâches actives |
| Nombre de livrables bloqués | Nombre de livrables possédant un blocage actif |
| Nombre de livrables à réviser | Nombre de livrables nécessitant une correction |
| Écart de charge | Charge réelle - charge estimée |
| Respect des échéances | Livrables validés à temps / livrables arrivés à échéance |
| Risques prioritaires ouverts | Nombre de risques actifs dont la criticité nécessite un traitement prioritaire |

Les indicateurs doivent être interprétés en tenant compte de leurs limites.

Le nombre de livrables validés ne reflète pas nécessairement leur complexité ou la charge restante.

Les livrables remplacés ou abandonnés sont exclus du calcul des taux portant sur le périmètre actif, mais restent présents dans l'historique.

Les indicateurs ne doivent pas encourager une validation prématurée ou superficielle.

## 17. Traçabilité des livrables

Les livrables peuvent être reliés aux éléments suivants :

| Élément | Convention |
|---|---|
| Tâches de la roadmap | G0.01, G1.01, etc. |
| Besoins | BES-XXX |
| Exigences fonctionnelles | EF-XXX |
| Exigences non fonctionnelles | ENF-XXX |
| Règles métier | RM-XXX |
| Cas d'utilisation | CU-XXX |
| Décisions architecturales | ADR-XXX |
| Cas de test | TC-XXX |
| Risques | RSK-XXX |
| Demandes de changement | CR-XXX |
| Issues GitHub | Numéro ou lien |
| Pull Requests | Numéro ou lien |
| Commits | Identifiant Git |
| Versions | Tag Git |

Les références sont renseignées progressivement lorsque les éléments correspondants sont disponibles.

Les preuves de validation peuvent être conservées dans les Pull Requests, les comptes rendus de revue, les rapports de tests et les documents associés.

Aucune preuve de validation ne doit être inventée.

## 18. Répartition des responsabilités

Dans le cadre initial du projet individuel, le responsable du projet cumule plusieurs responsabilités.

| Rôle | Responsabilité |
|---|---|
| Responsable du projet | Pilotage et coordination |
| Responsable produit | Validation des besoins et du périmètre |
| Concepteur | Élaboration et justification des solutions |
| Développeur | Réalisation des productions |
| Responsable qualité | Vérification des critères d'acceptation |
| Validateur | Autorisation de validation des livrables |
| Responsable des risques | Surveillance et traitement des risques |

Ces responsabilités peuvent être réparties entre plusieurs personnes si le projet évolue.

L'intelligence artificielle peut assister la réalisation, la recherche, la rédaction, la conception, l'implémentation et la vérification.

Elle ne peut pas se substituer à la validation humaine des livrables.

Le responsable doit comprendre les productions significatives qu'il valide.

## 19. Gestion des modifications du plan

Le plan des livrables constitue un document évolutif.

Des livrables peuvent être :

- Ajoutés.
- Complétés.
- Révisés.
- Déplacés.
- Remplacés.
- Abandonnés.

Toute modification significative doit être justifiée.

Lorsqu'un changement affecte le périmètre validé, les objectifs du projet ou les conditions de validation d'un jalon, il suit la procédure définie dans le document gestion-changements.md.

Les nouveaux livrables reçoivent des identifiants uniques à partir du prochain identifiant disponible.

Les identifiants existants ne sont pas renumérotés.

Les modifications doivent préserver la cohérence avec :

- ROADMAP.md.
- Les spécifications.
- Les périmètres des versions.
- Les risques.
- Les demandes de changement.
- Les tâches GitHub.
- Les comptes rendus de revue.

## 20. Sources de référence du suivi

| Support | Responsabilité |
|---|---|
| plan-livrables.md | Registre et critères d'acceptation des livrables |
| ROADMAP.md | Avancement global des tâches et jalons |
| GitHub Projects | Suivi opérationnel du travail |
| GitHub Issues | Description et suivi détaillé des tâches |
| Pull Requests | Revue et validation des modifications |
| Git | Historique versionné des productions |
| GitHub Releases | Identification des versions publiées |
| CHANGELOG.md | Historique des changements significatifs du logiciel |
| risques/ | Évaluation et traitement des risques |
| changements/ | Analyse et suivi des changements significatifs |
| revues/ | Comptes rendus de validation des jalons |
| docs/journal/ | Historique pédagogique et technique |

Les informations de suivi ne doivent pas être dupliquées inutilement entre les différents supports.

Le registre des livrables doit néanmoins rester cohérent avec les décisions et statuts enregistrés dans les outils opérationnels.

## 21. Procédure de validation d'un livrable

La validation d'un livrable suit les étapes suivantes :

1. Identifier le livrable et ses critères d'acceptation.
2. Vérifier ses dépendances et ses conditions de préparation.
3. Réaliser les productions attendues.
4. Vérifier leur conformité aux critères d'acceptation.
5. Appliquer la Definition of Done.
6. Identifier les éventuelles limitations.
7. Examiner les risques concernés.
8. Réaliser une revue personnelle.
9. Préparer les mises à jour documentaires et de suivi.
10. Autoriser la fusion des modifications.
11. Vérifier l'intégration dans la branche cible.
12. Confirmer le statut Validé et actualiser les indicateurs.

La validation du livrable doit correspondre à un état identifiable du projet.

Lorsqu'une mise à jour de statut est préparée dans la Pull Request du livrable, elle représente l'état attendu après intégration.

Si l'intégration échoue ou si un contrôle bloquant post-intégration échoue, le statut doit être corrigé.

## 22. Documents associés

- [Méthodologie de développement](methodologie.md)
- [Gestion des exigences](gestion-exigences.md)
- [Gestion des versions](gestion-versions.md)
- [Gestion des changements](gestion-changements.md)
- [Gestion des risques](gestion-risques.md)
- [Registre des risques](risques/README.md)
- [Registre des demandes de changement](changements/README.md)
- [Definition of Ready](definition-of-ready.md)
- [Definition of Done](definition-of-done.md)
- [Registre des revues](revues/README.md)
- [Modèle de revue](revues/TEMPLATE.md)
- [Roadmap](../../ROADMAP.md)
- [Changelog](../../CHANGELOG.md)

La stratégie Git, les modèles complémentaires et les instructions permanentes des agents seront référencés après leur création.