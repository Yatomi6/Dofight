# RSK-002 — Dépendance excessive à l'intelligence artificielle

## 1. Identification

| Propriété | Valeur |
|---|---|
| Identifiant | RSK-002 |
| Catégorie | Pédagogique et technique |
| Statut | Évalué |
| Responsable | Responsable du projet |
| Phases concernées | G0 à G7 |

## 2. Description

### Causes

- Génération de code sans compréhension suffisante.
- Délégation excessive des décisions techniques.
- Validation superficielle des modifications.
- Complexité croissante du logiciel.
- Accumulation de composants non maîtrisés.

### Événement redouté

Le développeur devient incapable de comprendre, maintenir ou faire évoluer une partie significative de Dofight sans assistance de l'intelligence artificielle.

### Conséquences

- Perte de maîtrise de l'architecture.
- Difficultés de correction et de maintenance.
- Augmentation du risque de régression.
- Acceptation de décisions techniques mal justifiées.
- Non-respect des objectifs pédagogiques du projet.

## 3. Évaluation initiale

| Critère | Valeur | Justification |
|---|---|---|
| Probabilité | 4/5 | L'assistance de l'IA occupe une place importante dans la réalisation du projet. |
| Impact | 4/5 | Une perte de maîtrise compromet la maintenabilité et les objectifs pédagogiques. |
| Criticité | 16/25 | Risque très élevé. |

## 4. Mesures existantes

- Méthodologie de développement supervisé définie lors de G0.04.
- Validation humaine des spécifications.
- Justification des décisions significatives.
- Revue des modifications avant fusion dans main.
- Progression par tâches et livrables.

L'efficacité réelle de ces mesures devra être évaluée pendant le développement.

## 5. Stratégie

Réduction du risque.

L'utilisation de l'intelligence artificielle reste autorisée, mais elle doit s'inscrire dans une démarche de compréhension, de vérification et de validation humaine.

## 6. Plan de traitement

| Action | Jalon cible | Statut |
|---|---|---|
| Définir les responsabilités de l'IA | G0.04 | Réalisée |
| Formaliser les préconditions de développement | G0.10 | Réalisée · [DoR intégrée](../definition-of-ready.md) par la PR #9 |
| Intégrer la compréhension du code dans la Definition of Done | G0.11 | Réalisée · DOD-C11 et [validation pédagogique](../definition-of-done.md#11-validation-pédagogique) intégrés par la PR #9 |
| Définir les instructions des agents dans AGENTS.md | G0.15 | À réaliser |
| Concevoir et justifier les modèles de données | G3 | À réaliser |
| Documenter les contrats des fonctions importantes | G3–G5 | À réaliser |
| Effectuer des revues personnelles du code | G4–G7 | À réaliser |
| Évaluer régulièrement les connaissances acquises | G0–G7 | En continu |

## 7. Indicateurs de surveillance

- Incapacité à expliquer une fonction critique.
- Incapacité à justifier une décision architecturale.
- Présence de dépendances introduites sans justification.
- Incapacité à expliquer les interactions entre composants.
- Échec d'une modification simple réalisée sans assistance directe.

Une incapacité significative à comprendre le code bloque la validation de la tâche concernée.

## 8. Plan de contingence

Si une perte de maîtrise est identifiée :

1. Suspendre les évolutions du composant concerné.
2. Examiner son architecture et ses dépendances.
3. Identifier les connaissances manquantes.
4. Étudier les concepts nécessaires.
5. Réaliser des exercices ou modifications autonomes.
6. Simplifier le composant lorsque sa complexité est injustifiée.
7. Vérifier la compréhension avant de reprendre le développement.

## 9. Risque résiduel cible

| Critère | Valeur |
|---|---|
| Probabilité | 2/5 |
| Impact | 4/5 |
| Criticité | 8/25 |

Cette cible devra être confirmée par des vérifications régulières de la compréhension personnelle.

## 10. Décision

Le risque justifie un traitement prioritaire.

L'utilisation de l'IA reste compatible avec les objectifs du projet sous réserve du respect des mécanismes de supervision et de validation.