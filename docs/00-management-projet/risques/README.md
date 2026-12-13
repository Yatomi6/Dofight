# Registre des risques — Dofight

## 1. Objectif

Ce registre centralise les risques identifiés au cours du projet Dofight.

Il permet de suivre leur criticité, leur traitement et leur évolution.

La procédure de gestion des risques est définie dans le document [Gestion des risques](../gestion-risques.md).

## 2. Conventions

Chaque risque possède un identifiant unique au format RSK-XXX.

Les fiches individuelles sont établies à partir du fichier [TEMPLATE.md](TEMPLATE.md).

La criticité est calculée selon la relation :

C = P × I

- P : probabilité, comprise entre 1 et 5.
- I : impact, compris entre 1 et 5.
- C : criticité, comprise entre 1 et 25.

## 3. Seuils de criticité

| Score | Niveau |
|---:|---|
| 1–4 | Faible |
| 5–9 | Modérée |
| 10–14 | Élevée |
| 15–19 | Très élevée |
| 20–25 | Critique |

## 4. Registre initial des risques

| Identifiant | Risque | Catégorie | P | I | C | Niveau | Phases concernées |
|---|---|---|---:|---:|---:|---|---|
| [RSK-001](RSK-001-manque-contributions.md) | Manque de contributions communautaires | Communautaire | 4 | 5 | 20 | Critique | G1–G7 |
| [RSK-002](RSK-002-dependance-ia.md) | Dépendance excessive à l'intelligence artificielle | Pédagogique | 4 | 4 | 16 | Très élevée | G0–G7 |
| [RSK-003](RSK-003-elargissement-perimetre.md) | Élargissement incontrôlé du périmètre | Organisationnelle | 4 | 4 | 16 | Très élevée | G0–G7 |
| [RSK-004](RSK-004-restrictions-juridiques.md) | Restrictions juridiques sur les contenus | Juridique | 3 | 5 | 15 | Très élevée | G1–G7 |
| [RSK-005](RSK-005-depassement-budget.md) | Dépassement du budget d'exploitation | Financière | 3 | 4 | 12 | Élevée | G3–G7 |
| [RSK-006](RSK-006-perte-donnees.md) | Perte ou corruption des données | Données | 3 | 5 | 15 | Très élevée | G4–G7 |
| [RSK-007](RSK-007-vulnerabilite-critique.md) | Vulnérabilité de sécurité critique | Sécurité | 3 | 5 | 15 | Très élevée | G3–G7 |
| [RSK-008](RSK-008-disponibilite-developpeur.md) | Manque de disponibilité du développeur | Humaine | 4 | 4 | 16 | Très élevée | G0–G7 |
| [RSK-009](RSK-009-architecture-inadaptee.md) | Architecture technique inadaptée | Technique | 3 | 4 | 12 | Élevée | G3–G5 |
| [RSK-010](RSK-010-performances-recherche.md) | Performances insuffisantes des recherches | Technique | 3 | 3 | 9 | Modérée | G3–G7 |
| [RSK-011](RSK-011-videos-indisponibles.md) | Indisponibilité des vidéos externes | Dépendances externes | 4 | 3 | 12 | Élevée | G5–G7 |
| [RSK-012](RSK-012-obsolescence-publications.md) | Obsolescence des publications après une mise à jour du jeu | Produit | 4 | 3 | 12 | Élevée | G5–G7 |
| [RSK-013](RSK-013-contributions-abusives.md) | Contributions abusives ou trompeuses | Communautaire | 3 | 4 | 12 | Élevée | G5–G7 |
| [RSK-014](RSK-014-dependance-fournisseur.md) | Dépendance à un fournisseur technique | Technique | 3 | 4 | 12 | Élevée | G3–G7 |
| [RSK-015](RSK-015-documentation-disproportionnee.md) | Documentation disproportionnée | Organisationnelle | 4 | 3 | 12 | Élevée | G0–G7 |
| [RSK-016](RSK-016-regressions.md) | Régressions après une modification | Qualité | 4 | 4 | 16 | Très élevée | G4–G7 |
| [RSK-017](RSK-017-exposition-secrets.md) | Exposition de secrets ou de données personnelles | Sécurité | 3 | 5 | 15 | Très élevée | G0–G7 |
| [RSK-018](RSK-018-indisponibilite-service.md) | Indisponibilité du service | Exploitation | 3 | 4 | 12 | Élevée | G6–G7 |

Les évaluations initiales sont qualitatives et seront révisées en fonction des informations acquises pendant le projet.

## 5. Synthèse initiale

| Niveau de criticité | Nombre de risques |
|---|---:|
| Critique | 1 |
| Très élevée | 8 |
| Élevée | 8 |
| Modérée | 1 |
| Faible | 0 |
| **Total** | **18** |

## 6. Matrice de criticité initiale

Les cellules contiennent les identifiants des risques associés à chaque combinaison de probabilité et d'impact.

| P / I | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| 5 | — | — | — | — | — |
| 4 | — | — | RSK-011, RSK-012, RSK-015 | RSK-002, RSK-003, RSK-008, RSK-016 | RSK-001 |
| 3 | — | — | RSK-010 | RSK-005, RSK-009, RSK-013, RSK-014, RSK-018 | RSK-004, RSK-006, RSK-007, RSK-017 |
| 2 | — | — | — | — | — |
| 1 | — | — | — | — | — |

## 7. Plan de traitement initial

| Identifiant | Action préventive principale | Jalon cible |
|---|---|---|
| RSK-001 | Interroger les joueurs et simplifier la contribution | G1, G2, G6 |
| RSK-002 | Encadrer l'utilisation de l'IA et imposer la compréhension du code | G0–G7 |
| RSK-003 | Contrôler le périmètre par MoSCoW et les Change Requests | G0, G2 |
| RSK-004 | Étudier les CGU, licences et droits d'utilisation des contenus | G1 |
| RSK-005 | Définir un plafond budgétaire, des quotas et des alertes | G3, G6 |
| RSK-006 | Prévoir des sauvegardes, migrations vérifiées et tests de restauration | G3, G6 |
| RSK-007 | Modéliser les menaces et tester les autorisations | G3, G5 |
| RSK-008 | Adapter les engagements à la disponibilité réelle et limiter le WIP | G0–G7 |
| RSK-009 | Comparer les solutions, documenter les ADR et réaliser un prototype | G3, G4 |
| RSK-010 | Définir des exigences mesurables et effectuer des tests de charge | G2, G5 |
| RSK-011 | Conserver les informations textuelles et gérer les liens indisponibles | G2, G5 |
| RSK-012 | Identifier la version du jeu associée aux publications | G2, G3 |
| RSK-013 | Concevoir la modération, les signalements et les protections antispam | G2, G5 |
| RSK-014 | Évaluer la portabilité des données et composants critiques | G3 |
| RSK-015 | Limiter les doublons documentaires et mesurer leur utilité | G0–G7 |
| RSK-016 | Mettre en place des tests automatisés et des revues de code | G4, G5 |
| RSK-017 | Exclure les secrets de Git, contrôler les accès et limiter les données collectées | G0–G7 |
| RSK-018 | Prévoir la surveillance, la récupération et les procédures d'exploitation | G6 |

## 8. Suivi des risques résiduels

| Identifiant | Criticité initiale | Criticité résiduelle cible | Criticité résiduelle réévaluée |
|---|---:|---:|---|
| RSK-001 | 20 | 10 | À évaluer |
| RSK-002 | 16 | 8 | À évaluer |
| RSK-003 | 16 | 8 | À évaluer |
| RSK-004 | 15 | 5 | À évaluer |
| RSK-005 | 12 | 6 | À évaluer |
| RSK-006 | 15 | 8 | À évaluer |
| RSK-007 | 15 | 5 | À évaluer |
| RSK-008 | 16 | 6 | À évaluer |
| RSK-009 | 12 | 6 | À évaluer |
| RSK-010 | 9 | 4 | À évaluer |
| RSK-011 | 12 | 8 | À évaluer |
| RSK-012 | 12 | 8 | À évaluer |
| RSK-013 | 12 | 6 | À évaluer |
| RSK-014 | 12 | 6 | À évaluer |
| RSK-015 | 12 | 4 | À évaluer |
| RSK-016 | 16 | 6 | À évaluer |
| RSK-017 | 15 | 5 | À évaluer |
| RSK-018 | 12 | 6 | À évaluer |

Les criticités résiduelles cibles représentent des objectifs prévisionnels. Elles ne constituent pas une preuve de l'efficacité des mesures.

Les criticités résiduelles réévaluées sont renseignées après vérification des actions de traitement.

## 9. Règles de suivi

- Les évaluations sont actualisées lorsque le contexte évolue.
- Les actions de traitement sont suivies jusqu'à leur vérification.
- Les risques matérialisés sont associés aux problèmes correspondants.
- Les risques acceptés restent surveillés lorsque nécessaire.
- Les risques clôturés restent identifiables.
- Les identifiants ne sont pas réutilisés.
- Les informations sensibles ne sont pas publiées dans ce registre.
- Les actions opérationnelles sont suivies dans GitHub Issues.
- Les fiches individuelles constituent la référence des évaluations détaillées, des statuts et des décisions de traitement.

## 10. Fréquence des revues

Pour la phase en cours, retenir une courte liste de risques qui peuvent changer une décision. Pour chacun, consigner dans l’issue ou la revue l’action, son déclencheur et la preuve attendue. Consulter les fiches historiques lorsque le risque devient pertinent. Réévaluer un score à partir de faits observés.

Le registre est examiné :

- À chaque revue de jalon.
- Avant chaque livraison significative.
- Lors d'un changement important.
- Après un incident significatif.
- Lors de l'introduction d'une dépendance critique.

Entre ces revues, actualiser les risques actifs lorsque leur déclencheur survient ou qu’une décision en dépend.

## 11. Historique des revues

| Date | Type de revue | Risques concernés | Référence |
|---|---|---|---|

Les comptes rendus de revue des jalons sont conservés dans le dossier [revues](../revues/).