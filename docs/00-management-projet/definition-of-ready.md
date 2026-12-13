# Definition of Ready — Dofight

**Statut** — Validée

**Tâche** — G0.10  
**Livrable** — LIV-009

La note de reprise signale une validation antérieure. Le document d’origine n’a pas été retrouvé dans les références Git consultées. Cette version est reconstituée à partir des critères de LIV-009 et des procédures du dépôt. Cette version a été intégrée par la PR #9.

## Vérification courante

Dans l’issue, préciser l’objectif, le résultat vérifiable et les prérequis ou blocages. Utiliser les critères détaillés ci-dessous lorsque le travail comporte des dépendances, des risques ou des décisions à clarifier.

## Objectif

La Definition of Ready (DoR) indique si une tâche est suffisamment comprise et préparée pour démarrer. Elle proportionne le travail de préparation aux incertitudes, dépendances et risques de la tâche.

| Référence | Question traitée |
|---|---|
| Definition of Ready | Le résultat attendu, les prérequis et les moyens de vérification sont-ils suffisamment définis pour démarrer ? |
| Critères d’acceptation | Quels résultats propres à cette tâche permettront de juger sa conformité ? |
| [Definition of Done](definition-of-done.md) | Quelles vérifications permettent d’intégrer puis de clôturer le travail ? |

## Affinage du backlog

1. Clarifier le besoin, le résultat attendu et le périmètre, puis associer les références applicables.
2. Formuler les critères d’acceptation et préciser comment observer les résultats.
3. Identifier les dépendances bloquantes, les risques et les décisions encore ouvertes.
4. Découper et estimer le travail, puis examiner les critères de préparation applicables.
5. Passer la tâche à l’état Ready après décision du responsable. Tant qu’un prérequis bloque, consigner le blocage et l’action qui permettra de le lever.

L’affinage se fait à l’approche du travail. Une évolution significative du périmètre ou des dépendances déclenche une nouvelle revue des critères concernés.

## User stories et INVEST

Pour un besoin fonctionnel, une user story précise le rôle, l’objectif et la valeur attendue. Par exemple, un joueur souhaite filtrer les combats publiés par classe afin de trouver des stratégies adaptées à son personnage. Un critère d’acceptation pourrait vérifier qu’après sélection d’une classe, chaque publication affichée contient au moins un participant de cette classe. Cet exemple illustre la méthode et reste à spécifier pendant G2.

| Critère INVEST | Application |
|---|---|
| Indépendante | Limiter les dépendances entre stories, puis rendre explicites celles qui subsistent. |
| Négociable | Préciser le besoin et laisser ouvertes les décisions de réalisation qui peuvent attendre. |
| Utile | Identifier le bénéfice pour un joueur ou un autre acteur. |
| Estimable | Délimiter le travail et identifier les inconnues qui faussent l’estimation. |
| Petite | Viser un résultat cohérent qui peut être réalisé et revu ensemble. |
| Testable | Décrire un résultat observable et les conditions de vérification. |

## Découpage et estimation

Découper autour de résultats vérifiables. Pour une recherche multicritère, un filtre par classe peut constituer une première tâche si son comportement est utilisable et vérifiable. Les combinaisons de filtres peuvent être traitées ensuite selon les besoins et les dépendances. Une étude courte et bornée peut lever une inconnue avant de préparer une tâche d’implémentation.

Estimer l’effort par ordre de grandeur, en incluant les vérifications, la documentation et la revue. Indiquer les hypothèses, les dépendances et les incertitudes qui peuvent modifier l’estimation. Réviser l’estimation si le périmètre évolue ou si une hypothèse importante est levée.

## Critères communs

| Identifiant | Critère de préparation |
|---|---|
| DOR-001 | L’objectif, le périmètre et le résultat attendu sont décrits. |
| DOR-002 | Le responsable, la priorité et les références au jalon, au livrable ou au besoin applicable sont identifiés. |
| DOR-003 | Les critères d’acceptation sont observables et les moyens de vérification sont identifiés. |
| DOR-004 | Les dépendances bloquantes sont résolues et les références, accès ou données nécessaires sont disponibles et autorisés. |
| DOR-005 | Les risques significatifs et les décisions préalables sont identifiés et traités au niveau requis pour démarrer. |
| DOR-006 | La tâche est suffisamment découpée et son effort est estimé avec les incertitudes pertinentes. |
| DOR-007 | Les décisions, les critères non applicables et les éventuelles exceptions sont consignés dans le support de suivi de la tâche. |

## Critères spécifiques

Appliquer les critères de chaque catégorie concernée en complément des critères communs.

| Identifiant | Type de tâche | Critère de préparation |
|---|---|---|
| DOR-008 | Documentation | Les lecteurs, les documents sources, les fichiers concernés et le contenu attendu sont identifiés. |
| DOR-009 | Étude ou spike | La question, les contraintes, la durée maximale et le résultat attendu sont définis. |
| DOR-010 | Fonctionnalité | Les acteurs, les comportements attendus, les règles métier applicables et les cas limites connus sont décrits. |
| DOR-011 | Correction | Le défaut observé, le comportement attendu et les conditions de reproduction ou les preuves disponibles sont décrits. |
| DOR-012 | Refactoring | Le problème technique, le périmètre et les comportements à préserver sont identifiés, avec un moyen de vérifier leur préservation. |
| DOR-013 | Migration de données | Le périmètre des données, les contraintes d’intégrité, les moyens de vérification et les besoins de récupération sont identifiés. |

## Préparation d’un travail assisté par IA

Avant de déléguer, fournir à l’agent le contexte utile, les sources applicables, le résultat attendu, les fichiers et actions autorisés ainsi que les critères de vérification. Le responsable tranche les décisions réservées, examine les hypothèses et comprend le résultat avant de l’approuver. Une information bloquante est signalée avec son impact et la décision attendue.

## Passage à Ready et exceptions

Le responsable valide le passage à Ready sur la base des critères communs et spécifiques applicables. Consigner dans le ticket ou le support de suivi les références consultées, les décisions et les vérifications à effectuer. Un critère non applicable reçoit une justification courte. Toute exception à un critère applicable est documentée avec son motif, son risque, son responsable et la condition de régularisation. Les urgences suivent la [gestion des changements](gestion-changements.md).

Pour préparer une évolution de la DoD, préciser les critères de LIV-010 ou les autres références affectées, l’incidence sur la revue des tâches et les vérifications documentaires à effectuer.

## Documents associés

- [Méthodologie](methodologie.md)
- [Plan des livrables](plan-livrables.md)
- [Gestion des exigences](gestion-exigences.md)
- [Gestion des risques](gestion-risques.md)
- [Risque RSK-002](risques/RSK-002-dependance-ia.md)
