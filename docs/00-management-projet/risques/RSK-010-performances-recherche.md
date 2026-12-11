# RSK-010 — Performances insuffisantes des recherches

## 1. Identification

| Propriété | Valeur |
|---|---|
| Identifiant | RSK-010 |
| Catégorie | Technique |
| Statut | Identifié — évaluation proposée |
| Responsable du risque | Responsable du projet |
| Horizon et phases concernées | G3–G7 |
| Date d'identification / dernière revue | À renseigner lors de la validation |

## 2. Description

### Causes

Requêtes complexes, volume croissant ou indexation inadaptée.

### Événement redouté

Les recherches dépassent les seuils de performance validés.

### Conséquences potentielles

Expérience dégradée et abandon de recherches.

## 3. Éléments exposés

Phases G3–G7. Les références EF, ENF, ADR et issues seront ajoutées lorsqu'elles existeront.

## 4. Évaluation initiale

| Critère | Valeur | Justification |
|---|---|---|
| Probabilité | 3/5 | Estimation qualitative fondée sur les causes identifiées et l'exposition prévue. |
| Impact | 3/5 | Expérience dégradée et abandon de recherches. |
| Criticité | 9/25 | Modérée selon la convention du projet. |

Ces notes sont des hypothèses initiales, non des fréquences mesurées. Elles doivent être confirmées par le responsable du projet.

## 5. Mesures existantes

Méthode ENF définie; aucun seuil réel validé. Les mesures définies ne sont pas assimilées à des contrôles opérationnels vérifiés.

## 6. Stratégie de traitement

Réduction du risque. Le traitement vise les causes et/ou les conséquences décrites ci-dessus.

## 7. Plan de traitement

| Action | Responsable | Jalon cible | Statut | Preuve attendue |
|---|---|---|---|---|
| Définir des conditions de mesure, tester la charge et analyser les requêtes | Responsable du projet | G2 puis G5 | À réaliser | Rapport de tests de charge reproductible |

## 8. Indicateurs de surveillance

| Seuil ou signal d'alerte | Fréquence | Action |
|---|---|---|
| Dépassement du seuil ENF validé | À chaque jalon et lors d'un changement pertinent; revue hebdomadaire si prioritaire et développement actif | Réévaluer le risque et ouvrir une action si nécessaire |

## 9. Plan de contingence

**Déclencheur :** matérialisation de l'événement redouté.

Identifier le goulot, optimiser et vérifier la non-régression. Documenter le problème et réévaluer le risque après intervention.

## 10. Risque résiduel cible

| Probabilité | Impact | Criticité |
|---|---|---|
| 2/5 | 2/5 | 4/25 |

Cible indicative, conditionnée par la réalisation et la vérification des mesures. Elle ne constitue pas un risque résiduel constaté.

## 11. Risque résiduel réévalué

Non évalué : preuves de mise en œuvre attendues.

## 12. Traçabilité

Issues, PR, exigences, ADR et rapports : à renseigner au fur et à mesure.

## 13. Décision

Acceptation du risque résiduel : en attente de validation humaine. Aucun contrôle essentiel ne peut être écarté sur la seule base du score.

## 14. Historique des évaluations

| Date | P | I | C | Justification |
|---|---:|---:|---:|---|
| À renseigner | 3 | 3 | 9 | Proposition initiale G0.09 |

## 15. Clôture

Non clos. Date, motif, preuves et validateur à renseigner lorsque l'exposition disparaît.
