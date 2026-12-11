# RSK-016 — Régressions après une modification

## 1. Identification

| Propriété | Valeur |
|---|---|
| Identifiant | RSK-016 |
| Catégorie | Qualité |
| Statut | Identifié — évaluation proposée |
| Responsable du risque | Responsable du projet |
| Horizon et phases concernées | G4–G7 |
| Date d'identification / dernière revue | À renseigner lors de la validation |

## 2. Description

### Causes

Couplage, modifications générées sans contrôle et couverture insuffisante.

### Événement redouté

Une modification casse un comportement auparavant conforme.

### Conséquences potentielles

Dégradation de qualité, retard ou incident en production.

## 3. Éléments exposés

Phases G4–G7. Les références EF, ENF, ADR et issues seront ajoutées lorsqu'elles existeront.

## 4. Évaluation initiale

| Critère | Valeur | Justification |
|---|---|---|
| Probabilité | 4/5 | Estimation qualitative fondée sur les causes identifiées et l'exposition prévue. |
| Impact | 4/5 | Dégradation de qualité, retard ou incident en production. |
| Criticité | 16/25 | Très élevée selon la convention du projet. |

Ces notes sont des hypothèses initiales, non des fréquences mesurées. Elles doivent être confirmées par le responsable du projet.

## 5. Mesures existantes

Revue PR et principes de vérification définis. Les mesures définies ne sont pas assimilées à des contrôles opérationnels vérifiés.

## 6. Stratégie de traitement

Réduction du risque. Le traitement vise les causes et/ou les conséquences décrites ci-dessus.

## 7. Plan de traitement

| Action | Responsable | Jalon cible | Statut | Preuve attendue |
|---|---|---|---|---|
| Créer des tests de non-régression, automatiser leur exécution et relier les tests aux exigences | Responsable du projet | G4–G5 | À réaliser | Rapports CI et tests associés aux exigences |

## 8. Indicateurs de surveillance

| Seuil ou signal d'alerte | Fréquence | Action |
|---|---|---|
| Échec de test bloquant ou anomalie sur une fonction auparavant valide | À chaque jalon et lors d'un changement pertinent; revue hebdomadaire si prioritaire et développement actif | Réévaluer le risque et ouvrir une action si nécessaire |

## 9. Plan de contingence

**Déclencheur :** matérialisation de l'événement redouté.

Bloquer la livraison, reproduire le défaut, corriger ou revenir à une version compatible. Documenter le problème et réévaluer le risque après intervention.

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
| À renseigner | 4 | 4 | 16 | Proposition initiale G0.09 |

## 15. Clôture

Non clos. Date, motif, preuves et validateur à renseigner lorsque l'exposition disparaît.
