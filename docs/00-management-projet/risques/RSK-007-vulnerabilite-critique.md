# RSK-007 — Vulnérabilité de sécurité critique

## 1. Identification

| Propriété | Valeur |
|---|---|
| Identifiant | RSK-007 |
| Catégorie | Sécurité |
| Statut | Identifié — évaluation proposée |
| Responsable du risque | Responsable du projet |
| Horizon et phases concernées | G3–G7 |
| Date d'identification / dernière revue | À renseigner lors de la validation |

## 2. Description

### Causes

Contrôles d’accès incomplets, dépendances vulnérables ou validation insuffisante.

### Événement redouté

Une faille critique permet un accès ou une action non autorisée.

### Conséquences potentielles

Atteinte aux comptes, données et confiance.

## 3. Éléments exposés

Phases G3–G7. Les références EF, ENF, ADR et issues seront ajoutées lorsqu'elles existeront.

## 4. Évaluation initiale

| Critère | Valeur | Justification |
|---|---|---|
| Probabilité | 3/5 | Estimation qualitative fondée sur les causes identifiées et l'exposition prévue. |
| Impact | 5/5 | Atteinte aux comptes, données et confiance. |
| Criticité | 15/25 | Très élevée selon la convention du projet. |

Ces notes sont des hypothèses initiales, non des fréquences mesurées. Elles doivent être confirmées par le responsable du projet.

## 5. Mesures existantes

Procédure de hotfix définie; sécurité applicative non vérifiée. Les mesures définies ne sont pas assimilées à des contrôles opérationnels vérifiés.

## 6. Stratégie de traitement

Réduction du risque. Le traitement vise les causes et/ou les conséquences décrites ci-dessus.

## 7. Plan de traitement

| Action | Responsable | Jalon cible | Statut | Preuve attendue |
|---|---|---|---|---|
| Modéliser les menaces; vérifier les autorisations côté serveur; analyser les dépendances et tester les accès | Responsable du projet | G3 puis G5 | À réaliser | Rapport de tests de sécurité et corrections vérifiées |

## 8. Indicateurs de surveillance

| Seuil ou signal d'alerte | Fréquence | Action |
|---|---|---|
| Vulnérabilité critique confirmée ou test d’autorisation en échec | À chaque jalon et lors d'un changement pertinent; revue hebdomadaire si prioritaire et développement actif | Réévaluer le risque et ouvrir une action si nécessaire |

## 9. Plan de contingence

**Déclencheur :** matérialisation de l'événement redouté.

Isoler la fonction exposée, traiter en urgence et vérifier la correction avant remise en service. Documenter le problème et réévaluer le risque après intervention.

## 10. Risque résiduel cible

| Probabilité | Impact | Criticité |
|---|---|---|
| 1/5 | 5/5 | 5/25 |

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
