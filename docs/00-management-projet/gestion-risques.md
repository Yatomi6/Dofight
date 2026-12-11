# Gestion des risques — Dofight

**Statut :** Proposée

**Tâche associée :** G0.09

**Livrable :** LIV-008

## 1. Objectif

Ce document définit les principes et procédures de gestion des risques appliqués au projet Dofight.

Il vise à :

- Identifier les événements susceptibles d'affecter les objectifs du projet.
- Évaluer leur probabilité et leurs conséquences.
- Prioriser les risques.
- Définir des stratégies de traitement proportionnées.
- Anticiper les situations défavorables.
- Maîtriser les risques résiduels.
- Garantir la traçabilité des décisions.

## 2. Définitions

Un risque est un événement ou une situation incertaine susceptible d'affecter les objectifs du projet.

Un problème correspond à une situation défavorable déjà présente.

Une cause est un facteur susceptible de provoquer un événement.

Une conséquence représente un effet potentiel ou réel de cet événement.

Une contrainte constitue une limitation connue du projet.

Une hypothèse représente une information supposée vraie mais non entièrement confirmée.

## 3. Catégories de risques

Les risques peuvent notamment appartenir aux catégories suivantes :

- Produit.
- Communautaire.
- Technique.
- Organisationnelle.
- Humaine.
- Pédagogique.
- Financière.
- Juridique.
- Sécurité.
- Données.
- Qualité.
- Exploitation.
- Dépendances externes.

Un risque peut relever de plusieurs catégories.

## 4. Identification

Les risques sont identifiés durant toutes les phases du projet.

Leur formulation distingue autant que possible :

- Les causes.
- L'événement redouté.
- Les conséquences potentielles.
- Les objectifs et éléments exposés.

Les risques sont identifiés notamment lors des études, des revues, des changements significatifs, des expérimentations techniques et des incidents.

## 5. Conventions d'identification

Chaque risque possède un identifiant unique au format RSK-XXX.

Les identifiants sont permanents et ne sont pas réutilisés.

Le registre central est conservé dans risques/README.md.

Les fiches individuelles respectent la convention suivante :

RSK-XXX-nom-explicite.md

Leur structure est définie dans risques/TEMPLATE.md.

## 6. Processus de gestion

La gestion des risques comprend les activités suivantes :

1. Identification.
2. Analyse des causes et conséquences.
3. Évaluation de la probabilité et de l'impact.
4. Priorisation.
5. Sélection d'une stratégie de traitement.
6. Planification et réalisation des actions.
7. Réévaluation du risque résiduel.
8. Surveillance.
9. Acceptation ou clôture lorsque justifiée.

Ce processus est continu et itératif.

## 7. Évaluation des risques

La criticité d'un risque est calculée selon la relation :

C = P × I

Avec :

- P : probabilité, comprise entre 1 et 5.
- I : impact, compris entre 1 et 5.
- C : criticité, comprise entre 1 et 25.

Cette méthode constitue une évaluation qualitative et non une mesure statistique exacte.

L'évaluation précise l'horizon considéré, les hypothèses significatives et les informations disponibles.

### 7.1. Probabilité

| Note | Niveau | Description |
|---|---|---|
| 1 | Très faible | Événement exceptionnel |
| 2 | Faible | Événement possible mais peu attendu |
| 3 | Moyenne | Événement raisonnablement envisageable |
| 4 | Élevée | Événement susceptible de se produire |
| 5 | Très élevée | Événement fortement attendu |

### 7.2. Impact

| Note | Niveau | Description |
|---|---|---|
| 1 | Négligeable | Conséquences mineures et facilement réversibles |
| 2 | Faible | Perturbation limitée |
| 3 | Modéré | Retard ou modification significative d'un livrable |
| 4 | Majeur | Remise en cause d'un jalon ou d'une version |
| 5 | Critique | Menace pour la viabilité, la sécurité, les données ou la conformité du projet |

L'évaluation prend en compte les différentes dimensions affectées.

L'impact retenu correspond à la conséquence crédible la plus grave parmi les dimensions étudiées.

### 7.3. Criticité

| Score | Niveau | Traitement attendu |
|---|---|---|
| 1–4 | Faible | Surveillance simple |
| 5–9 | Modérée | Traitement ou acceptation justifiée |
| 10–14 | Élevée | Plan de traitement nécessaire |
| 15–19 | Très élevée | Traitement prioritaire |
| 20–25 | Critique | Décision et traitement immédiats |

Les obligations légales et les menaces critiques peuvent nécessiter un traitement prioritaire indépendamment du score obtenu.

## 8. Documentation des risques

Tous les risques identifiés sont enregistrés dans le registre central.

Une fiche individuelle est obligatoire pour les risques dont la criticité est supérieure ou égale à 15.

Elle est également créée lorsqu'une analyse approfondie est nécessaire, indépendamment de la criticité.

Les risques de criticité comprise entre 10 et 14 disposent au minimum d'un plan de traitement identifiable.

Les informations détaillées ne sont pas dupliquées inutilement entre le registre et les fiches.

## 9. Stratégies de traitement

Les stratégies possibles sont :

- Évitement : supprimer l'activité à l'origine du risque.
- Réduction : diminuer la probabilité ou l'impact.
- Transfert : transférer une partie des conséquences ou responsabilités lorsque cela est possible.
- Acceptation : accepter explicitement le risque résiduel.

Plusieurs stratégies peuvent être combinées.

Chaque décision de traitement est proportionnée à la criticité, aux conséquences, aux ressources disponibles et aux obligations applicables.

## 10. Actions préventives et contingence

Les risques significatifs disposent :

- D'actions préventives.
- D'un responsable.
- D'échéances ou jalons cibles.
- De critères de vérification des actions.
- D'indicateurs de surveillance.
- D'un plan de contingence lorsque nécessaire.

Le plan de contingence définit les actions à entreprendre si le risque se matérialise.

## 11. Risques résiduels

Le projet distingue :

- Le risque initial.
- Le risque résiduel cible.
- Le risque résiduel réévalué après mise en œuvre des traitements.

Une action planifiée n'est pas considérée comme réalisée.

L'efficacité des mesures doit être examinée à partir d'éléments vérifiables.

L'acceptation d'un risque résiduel significatif nécessite une justification explicite.

## 12. Indicateurs de surveillance

Des Key Risk Indicators peuvent être définis afin de détecter l'augmentation ou la matérialisation d'un risque.

Chaque indicateur précise, lorsque pertinent :

- La grandeur observée.
- La méthode de mesure.
- La fréquence de surveillance.
- Le seuil d'alerte.
- L'action à entreprendre.

Les seuils sont définis progressivement en fonction des besoins et informations disponibles.

## 13. Cycle de vie

| Statut | Description |
|---|---|
| Identifié | Risque enregistré |
| Évalué | Probabilité et impact analysés |
| En traitement | Actions de traitement engagées |
| Sous surveillance | Mesures appliquées et surveillées |
| Accepté | Risque résiduel explicitement accepté |
| Matérialisé | Événement redouté survenu |
| Clos | Risque devenu non applicable |

Un risque accepté peut faire l'objet d'une nouvelle évaluation.

Un risque matérialisé donne lieu au traitement d'un problème ou d'un incident.

La clôture d'un risque doit être justifiée.

## 14. Revues des risques

Les risques sont examinés :

- À chaque revue de jalon.
- Lors de la préparation d'une livraison.
- Lors d'un changement significatif.
- Après un incident important.
- Lors de l'introduction d'une dépendance critique.

Une revue rapide hebdomadaire des risques prioritaires est recommandée pendant les périodes de développement actif.

Les évaluations sont actualisées lorsque les informations ou le contexte évoluent.

## 15. Intégration au management du projet

Les risques peuvent être associés :

- Aux besoins et exigences.
- Aux règles métier.
- Aux livrables.
- Aux décisions architecturales.
- Aux demandes de changement.
- Aux tâches GitHub.
- Aux versions et jalons.

Les actions de traitement nécessitant du travail sont suivies dans GitHub Issues.

Les risques bloquants sont examinés lors des revues de jalon et de livraison.

## 16. Responsabilités

Le responsable du projet assure l'identification, l'évaluation, la surveillance et l'acceptation des risques.

Il distingue la responsabilité de suivi du risque de celle de réalisation des actions.

L'intelligence artificielle peut assister l'identification des risques, l'analyse de leurs conséquences et la recherche de mesures de traitement.

Elle ne peut pas accepter seule un risque significatif ni autoriser la suppression d'un contrôle essentiel.

## 17. Confidentialité

Le registre ne doit pas contenir de secrets, de données personnelles inutiles ou de détails exploitables concernant des vulnérabilités non corrigées.

Les informations sensibles font l'objet d'un suivi dans un espace approprié et à accès restreint.

## 18. Clôture

Un risque peut être clôturé lorsque son exposition a disparu ou qu'il n'est plus applicable au périmètre du projet.

La clôture précise sa justification, sa date et les éventuelles preuves associées.

Les risques clôturés restent identifiables afin de préserver l'historique du projet.