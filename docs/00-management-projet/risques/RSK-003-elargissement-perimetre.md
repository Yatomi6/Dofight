# RSK-003 — Élargissement incontrôlé du périmètre

## 1. Identification

| Propriété | Valeur |
|---|---|
| Identifiant | RSK-003 |
| Catégorie | Organisationnelle |
| Statut | Identifié — évaluation proposée |
| Responsable du risque | Responsable du projet |
| Horizon et phases concernées | G0–G7 |
| Date d'identification / dernière revue | À renseigner lors de la validation |

## 2. Description

### Causes

Suggestions successives, facilité apparente de génération de code et absence de limite de capacité.

### Événement redouté

Ajout de fonctionnalités hors périmètre sans arbitrage.

### Conséquences potentielles

Retards, dispersion, MVP jamais stabilisé.

## 3. Éléments exposés

Phases G0–G7. Les références EF, ENF, ADR et issues seront ajoutées lorsqu'elles existeront.

## 4. Évaluation initiale

| Critère | Valeur | Justification |
|---|---|---|
| Probabilité | 4/5 | Estimation qualitative fondée sur les causes identifiées et l'exposition prévue. |
| Impact | 4/5 | Retards, dispersion, MVP jamais stabilisé. |
| Criticité | 16/25 | Très élevée selon la convention du projet. |

Ces notes sont des hypothèses initiales, non des fréquences mesurées. Elles doivent être confirmées par le responsable du projet.

## 5. Mesures existantes

MoSCoW et procédure CR définies. Les mesures définies ne sont pas assimilées à des contrôles opérationnels vérifiés.

## 6. Stratégie de traitement

Réduction du risque. Le traitement vise les causes et/ou les conséquences décrites ci-dessus.

## 7. Plan de traitement

| Action | Responsable | Jalon cible | Statut | Preuve attendue |
|---|---|---|---|---|
| Comparer chaque ajout au périmètre et à la capacité; soumettre les changements significatifs à une CR | Responsable du projet | G0–G2 | À réaliser | Périmètre de version et CR approuvées |

## 8. Indicateurs de surveillance

| Seuil ou signal d'alerte | Fréquence | Action |
|---|---|---|
| Must > 60 % de la capacité ou ajout non approuvé | À chaque jalon et lors d'un changement pertinent; revue hebdomadaire si prioritaire et développement actif | Réévaluer le risque et ouvrir une action si nécessaire |

## 9. Plan de contingence

**Déclencheur :** matérialisation de l'événement redouté.

Suspendre les ajouts, réexaminer le périmètre et replanifier. Documenter le problème et réévaluer le risque après intervention.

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
| À renseigner | 4 | 4 | 16 | Proposition initiale G0.09 |

## 15. Clôture

Non clos. Date, motif, preuves et validateur à renseigner lorsque l'exposition disparaît.
