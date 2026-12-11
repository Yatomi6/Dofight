# RSK-006 — Perte ou corruption des données

## 1. Identification

| Propriété | Valeur |
|---|---|
| Identifiant | RSK-006 |
| Catégorie | Données |
| Statut | Identifié — évaluation proposée |
| Responsable du risque | Responsable du projet |
| Horizon et phases concernées | G4–G7 |
| Date d'identification / dernière revue | À renseigner lors de la validation |

## 2. Description

### Causes

Erreur humaine, migration destructive, panne ou sauvegarde inutilisable.

### Événement redouté

Des publications ou comptes deviennent perdus ou incohérents.

### Conséquences potentielles

Perte de contributions, interruption et perte de confiance.

## 3. Éléments exposés

Phases G4–G7. Les références EF, ENF, ADR et issues seront ajoutées lorsqu'elles existeront.

## 4. Évaluation initiale

| Critère | Valeur | Justification |
|---|---|---|
| Probabilité | 3/5 | Estimation qualitative fondée sur les causes identifiées et l'exposition prévue. |
| Impact | 5/5 | Perte de contributions, interruption et perte de confiance. |
| Criticité | 15/25 | Très élevée selon la convention du projet. |

Ces notes sont des hypothèses initiales, non des fréquences mesurées. Elles doivent être confirmées par le responsable du projet.

## 5. Mesures existantes

Principes de migration et récupération définis; aucun dispositif vérifié. Les mesures définies ne sont pas assimilées à des contrôles opérationnels vérifiés.

## 6. Stratégie de traitement

Réduction du risque. Le traitement vise les causes et/ou les conséquences décrites ci-dessus.

## 7. Plan de traitement

| Action | Responsable | Jalon cible | Statut | Preuve attendue |
|---|---|---|---|---|
| Définir objectifs de récupération; automatiser les sauvegardes; tester les migrations et restaurations | Responsable du projet | G3 puis G6 | À réaliser | Rapport de restauration et contrôles d’intégrité |

## 8. Indicateurs de surveillance

| Seuil ou signal d'alerte | Fréquence | Action |
|---|---|---|
| Échec de sauvegarde ou contrôle d’intégrité | À chaque jalon et lors d'un changement pertinent; revue hebdomadaire si prioritaire et développement actif | Réévaluer le risque et ouvrir une action si nécessaire |

## 9. Plan de contingence

**Déclencheur :** matérialisation de l'événement redouté.

Limiter les écritures, identifier le périmètre, restaurer ou corriger sans écraser les contributions récupérables. Documenter le problème et réévaluer le risque après intervention.

## 10. Risque résiduel cible

| Probabilité | Impact | Criticité |
|---|---|---|
| 2/5 | 4/5 | 8/25 |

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
| À renseigner | 3 | 5 | 15 | Proposition initiale G0.09 |

## 15. Clôture

Non clos. Date, motif, preuves et validateur à renseigner lorsque l'exposition disparaît.
