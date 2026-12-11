# RSK-009 — Architecture technique inadaptée

## 1. Identification

| Propriété | Valeur |
|---|---|
| Identifiant | RSK-009 |
| Catégorie | Technique |
| Statut | Identifié — évaluation proposée |
| Responsable du risque | Responsable du projet |
| Horizon et phases concernées | G3–G5 |
| Date d'identification / dernière revue | À renseigner lors de la validation |

## 2. Description

### Causes

Choix prématurés ou complexité disproportionnée.

### Événement redouté

La solution ne satisfait pas les contraintes importantes.

### Conséquences potentielles

Refonte, retard ou maintenance difficile.

## 3. Éléments exposés

Phases G3–G5. Les références EF, ENF, ADR et issues seront ajoutées lorsqu'elles existeront.

## 4. Évaluation initiale

| Critère | Valeur | Justification |
|---|---|---|
| Probabilité | 3/5 | Estimation qualitative fondée sur les causes identifiées et l'exposition prévue. |
| Impact | 4/5 | Refonte, retard ou maintenance difficile. |
| Criticité | 12/25 | Élevée selon la convention du projet. |

Ces notes sont des hypothèses initiales, non des fréquences mesurées. Elles doivent être confirmées par le responsable du projet.

## 5. Mesures existantes

Étude comparative et prototype prévus. Les mesures définies ne sont pas assimilées à des contrôles opérationnels vérifiés.

## 6. Stratégie de traitement

Réduction du risque. Le traitement vise les causes et/ou les conséquences décrites ci-dessus.

## 7. Plan de traitement

| Action | Responsable | Jalon cible | Statut | Preuve attendue |
|---|---|---|---|---|
| Comparer les options, documenter les ADR et expérimenter les hypothèses critiques | Responsable du projet | G3–G4 | À réaliser | ADR et rapport du prototype |

## 8. Indicateurs de surveillance

| Seuil ou signal d'alerte | Fréquence | Action |
|---|---|---|
| Hypothèse critique invalidée ou contrainte non satisfaite | À chaque jalon et lors d'un changement pertinent; revue hebdomadaire si prioritaire et développement actif | Réévaluer le risque et ouvrir une action si nécessaire |

## 9. Plan de contingence

**Déclencheur :** matérialisation de l'événement redouté.

Réouvrir la décision architecturale via CR et tester une alternative. Documenter le problème et réévaluer le risque après intervention.

## 10. Risque résiduel cible

| Probabilité | Impact | Criticité |
|---|---|---|
| 2/5 | 3/5 | 6/25 |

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
| À renseigner | 3 | 4 | 12 | Proposition initiale G0.09 |

## 15. Clôture

Non clos. Date, motif, preuves et validateur à renseigner lorsque l'exposition disparaît.
