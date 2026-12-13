# Definition of Done — Dofight

**Statut :** Validée

**Tâche associée :** G0.11

**Livrable :** LIV-010

## Vérification courante

Avant fusion, relire le diff, vérifier les critères d’acceptation et pouvoir expliquer le changement. Noter les preuves et limites dans la PR. Après fusion, vérifier le résultat sur la branche cible et consigner la preuve dans l’issue. Appliquer les critères détaillés pertinents, notamment pour les permissions, les migrations et les données.

## 1. Objectif

Ce document définit les conditions de qualité, de vérification, de compréhension et d'intégration qu'une tâche doit satisfaire avant d'être considérée comme terminée dans le projet Dofight.

La Definition of Done, ou DoD, vise à :

- Garantir la conformité aux exigences.
- Respecter les règles métier applicables.
- Prévenir les régressions.
- Garantir la qualité et la maintenabilité des productions.
- Préserver la sécurité et l'intégrité des données.
- Assurer la cohérence documentaire.
- Garantir la traçabilité des modifications.
- Garantir la compréhension personnelle du travail réalisé.

## 2. Principes

Une tâche n'est pas terminée uniquement parce qu'une implémentation existe ou parce qu'elle semble fonctionner.

La finalisation repose sur des critères vérifiables, des preuves adaptées et une validation humaine.

La Definition of Done distingue :

- Les conditions nécessaires avant l'autorisation de fusion.
- Les conditions nécessaires après intégration pour clôturer la tâche.

Les vérifications sont proportionnées à la nature, à la complexité et aux risques de la tâche.

## 3. Distinction avec les autres mécanismes de validation

| Mécanisme | Responsabilité |
|---|---|
| Definition of Ready | Définir les conditions de préparation |
| Critères d'acceptation | Définir les résultats spécifiques attendus |
| Definition of Done | Définir les conditions de qualité et de finalisation |
| Release Checklist | Définir les conditions de livraison d'une version |

Une tâche terminée n'est pas nécessairement livrée en production.

La livraison d’une version suit les conditions de la [gestion des versions](gestion-versions.md).

## 4. Principes de qualité logicielle

Le développement privilégie :

- La lisibilité.
- La simplicité.
- La maintenabilité.
- La modularité.
- La cohérence des responsabilités.
- La limitation du couplage.
- La maîtrise des dépendances.
- La testabilité.
- La gestion explicite des erreurs.

Les principes SOLID, KISS, DRY, YAGNI et Separation of Concerns sont appliqués lorsque pertinents.

Leur application doit rester proportionnée aux besoins du système.

Les abstractions et dépendances supplémentaires doivent être justifiées par un bénéfice identifiable.

Les conventions techniques détaillées sont définies pendant la phase de conception.

## 5. Critères communs

### 5.1. Critères avant fusion

| Identifiant | Critère |
|---|---|
| DOD-C01 | Le travail réalisé respecte le périmètre autorisé. |
| DOD-C02 | Les critères d'acceptation sont satisfaits. |
| DOD-C03 | Les exigences et règles métier applicables sont respectées. |
| DOD-C04 | Les vérifications applicables sont réalisées et réussies. |
| DOD-C05 | Les productions sont lisibles, cohérentes et maintenables. |
| DOD-C06 | Les contrôles de sécurité, de confidentialité et de conformité applicables sont satisfaits. |
| DOD-C07 | Les vérifications de non-régression applicables sont satisfaites. |
| DOD-C08 | La documentation concernée est actualisée. |
| DOD-C09 | Les références de traçabilité nécessaires sont renseignées. |
| DOD-C10 | Les nouveaux risques et les risques résiduels significatifs sont examinés. |
| DOD-C11 | Le responsable comprend et peut justifier le travail réalisé. |
| DOD-C12 | Les modifications sont versionnées, relues et dépourvues de changements non autorisés. |
| DOD-C13 | Le responsable du projet a explicitement autorisé l'intégration. |

### 5.2. Critères après fusion

| Identifiant | Critère |
|---|---|
| DOD-C14 | La production est intégrée dans la branche cible prévue. |
| DOD-C15 | Les vérifications post-intégration applicables sont satisfaites. |
| DOD-C16 | Les tickets, livrables et éléments de suivi concernés sont actualisés. |

Une tâche ne peut être déclarée Done tant que les critères applicables avant et après intégration ne sont pas satisfaits.

## 6. Critères spécifiques

### 6.1. Tâches documentaires

| Identifiant | Critère |
|---|---|
| DOD-D01 | Le contenu attendu est disponible et complet. |
| DOD-D02 | Les informations sont exactes et les hypothèses ou incertitudes sont identifiées. |
| DOD-D03 | Les liens et références applicables sont vérifiés. |
| DOD-D04 | Le document respecte les conventions rédactionnelles. |
| DOD-D05 | La cohérence avec les autres documents concernés est vérifiée. |

### 6.2. Études techniques et Spikes

| Identifiant | Critère |
|---|---|
| DOD-S01 | La question initiale est traitée. |
| DOD-S02 | Les solutions étudiées et les critères de comparaison sont documentés. |
| DOD-S03 | Les expérimentations sont reproductibles lorsque nécessaire. |
| DOD-S04 | Les conclusions, limites et incertitudes restantes sont explicites. |
| DOD-S05 | Les décisions significatives sont documentées ou référencées dans un ADR. |

Une étude peut être clôturée sans solution définitive lorsque son résultat, ses limites et les actions complémentaires nécessaires sont documentés.

### 6.3. Fonctionnalités

| Identifiant | Critère |
|---|---|
| DOD-F01 | Les comportements nominaux et alternatifs attendus sont implémentés. |
| DOD-F02 | Les erreurs et cas limites applicables sont traités. |
| DOD-F03 | Les permissions et contraintes d'intégrité sont respectées. |
| DOD-F04 | Les tests unitaires, d'intégration et de bout en bout pertinents sont réalisés et réussis. |
| DOD-F05 | Les contrats, types et interfaces nécessaires sont actualisés. |
| DOD-F06 | Les exigences d'accessibilité applicables sont respectées. |
| DOD-F07 | Les exigences de performance applicables sont respectées. |

### 6.4. Corrections d'anomalies

| Identifiant | Critère |
|---|---|
| DOD-B01 | L'anomalie est corrigée et la correction vérifiée. |
| DOD-B02 | La cause de l'anomalie est identifiée dans la mesure du possible. |
| DOD-B03 | Un test de non-régression est ajouté lorsque pertinent. |
| DOD-B04 | Les effets secondaires de la correction sont examinés. |

### 6.5. Refactoring et dette technique

| Identifiant | Critère |
|---|---|
| DOD-R01 | Le problème technique ou le compromis identifié est traité. |
| DOD-R02 | Les comportements fonctionnels attendus sont préservés. |
| DOD-R03 | Les vérifications de non-régression sont satisfaites. |
| DOD-R04 | Les bénéfices et compromis de la modification sont documentés. |
| DOD-R05 | La documentation architecturale est actualisée lorsque nécessaire. |

### 6.6. Migrations de données

| Identifiant | Critère |
|---|---|
| DOD-M01 | La migration est versionnée. |
| DOD-M02 | La migration est testée sur des données représentatives et autorisées. |
| DOD-M03 | Les contraintes d'intégrité sont vérifiées. |
| DOD-M04 | Les conséquences sur les données existantes sont analysées. |
| DOD-M05 | Une stratégie de récupération adaptée est disponible. |
| DOD-M06 | Les modèles de données et leur documentation sont actualisés. |

Les critères spécifiques sont cumulables lorsque plusieurs catégories de travaux sont concernées.

## 7. Vérifications et tests

Les vérifications sont définies à partir des exigences, des règles métier, des contrats et des risques concernés.

Elles peuvent notamment comprendre :

- Des tests unitaires.
- Des tests d'intégration.
- Des tests système.
- Des tests de bout en bout.
- Des tests d'acceptation.
- Des tests de non-régression.
- Des tests de performance.
- Des vérifications de sécurité.
- Des vérifications d'accessibilité.
- Des revues documentaires.

Les tests nécessaires doivent couvrir les comportements nominaux, les erreurs, les cas limites et les contraintes importantes.

Un test bloquant en échec interdit la validation de la tâche.

Les tests ne doivent pas être supprimés, désactivés ou affaiblis dans le seul but de permettre l'intégration d'une implémentation non conforme.

Une modification légitime d'un comportement attendu peut nécessiter une actualisation des tests selon la procédure de gestion des changements.

## 8. Couverture des tests

La couverture des tests constitue un indicateur complémentaire de qualité.

Elle peut concerner les lignes, les instructions, les fonctions et les branches du code.

Une couverture élevée ne garantit pas l'absence de défauts ni la pertinence des assertions.

Les comportements métier critiques, les autorisations et les contraintes d'intégrité doivent être vérifiés indépendamment d'un objectif global de couverture.

Les seuils quantitatifs, périmètres et règles de calcul seront définis dans la stratégie de tests pendant la phase de conception.

## 9. Analyse statique et contrôles automatisés

Les productions logicielles doivent satisfaire les contrôles configurés et applicables au projet.

Ces contrôles peuvent notamment concerner :

- Le formatage.
- Les conventions de code.
- La vérification des types.
- La compilation.
- L'analyse statique.
- La recherche de vulnérabilités.
- La vérification des dépendances.
- La détection des secrets.
- L'exécution automatisée des tests.

Les outils et seuils sont déterminés lors de la sélection des technologies et de l'initialisation de l'environnement de développement.

Un contrôle bloquant en échec doit être traité avant l'autorisation d'intégration.

## 10. Revue des modifications

Toute modification significative fait l'objet d'une revue avant son intégration.

La revue examine notamment :

- Le respect du périmètre.
- La conformité fonctionnelle.
- La cohérence architecturale.
- La qualité du code.
- Les structures de données.
- Les algorithmes et leur complexité lorsque pertinente.
- Les permissions et contraintes de sécurité.
- Les dépendances introduites.
- La pertinence des tests.
- Les conséquences sur la documentation.
- Les risques et effets secondaires.

L'assistance d'une intelligence artificielle peut compléter la revue.

Elle ne remplace pas la validation personnelle du responsable du projet.

## 11. Validation pédagogique

Le responsable du projet doit comprendre les productions significatives qu'il valide, indépendamment de leur mode de réalisation.

Pour un composant logiciel significatif, il doit notamment être capable d'expliquer :

- Sa responsabilité.
- Ses entrées et sorties.
- Ses contrats et contraintes.
- Son fonctionnement général.
- Ses dépendances.
- Ses effets de bord.
- Les erreurs possibles.
- Les algorithmes utilisés.
- Les complexités pertinentes.
- Les vérifications réalisées.
- Les principaux choix et compromis de conception.

Lorsque pertinent, la compréhension peut être vérifiée par une modification simple réalisée de manière autonome, une explication technique, un exercice ou une revue approfondie.

Une incapacité significative à comprendre le travail bloque sa validation.

Pour une tâche documentaire, la revue personnelle porte sur la capacité à expliquer les règles retenues, leurs conséquences et les vérifications effectuées. Pour G0.11, le responsable doit pouvoir déterminer à quel moment autoriser la fusion et comment traiter un contrôle post-intégration en échec.

## 12. Utilisation de l'intelligence artificielle

Les productions réalisées avec l'assistance d'une intelligence artificielle sont soumises aux mêmes critères que les productions réalisées manuellement.

Les agents peuvent assister :

- L'implémentation.
- La rédaction des tests.
- L'analyse statique.
- La recherche d'anomalies.
- La revue des modifications.
- L'actualisation de la documentation.

Ils doivent signaler les vérifications non réalisées, les échecs, les hypothèses et les limites identifiées.

Ils ne doivent pas inventer des résultats de tests, déclarer une vérification réussie sans preuve ou modifier les critères d'acceptation sans autorisation.

Ils ne peuvent pas décider seuls de la validation humaine, de l'intégration dans main ou de la livraison d'une version.

Les instructions opérationnelles seront formalisées lors de G0.15.

## 13. Documentation et traçabilité

Les modifications nécessitent l'actualisation des documents affectés lorsque leur contenu devient incomplet ou incorrect.

Ces documents peuvent notamment concerner :

- Les exigences.
- Les règles métier.
- Les cas d'utilisation.
- Les modèles de données.
- Les diagrammes.
- Les contrats des fonctions.
- Les décisions architecturales.
- Les risques.
- Les demandes de changement.
- Les plans de tests.
- La matrice de traçabilité.
- Le changelog.
- Les instructions d'utilisation.

Les modifications significatives des références validées respectent la procédure de gestion des changements.

Les preuves de vérification sont identifiables à partir des tests, rapports, commits, Pull Requests ou comptes rendus associés.

## 14. Intégration continue

Les contrôles répétitifs et automatisables sont progressivement intégrés à une chaîne d'intégration continue.

Les Pull Requests doivent satisfaire les vérifications bloquantes configurées.

L'automatisation ne remplace pas les contrôles manuels nécessaires.

Les vérifications effectuées correspondent à l'état exact des modifications soumises à validation.

Une modification ultérieure significative nécessite une nouvelle vérification des contrôles concernés.

## 15. Intégration et clôture

La fusion d'une Pull Request est autorisée lorsque les critères communs et spécifiques applicables avant fusion sont satisfaits.

Après intégration :

1. Vérifier la présence de la production dans la branche cible.
2. Examiner les résultats des contrôles post-intégration applicables.
3. Actualiser les éléments de suivi concernés.
4. Clôturer la tâche.

En cas d'échec d'un contrôle post-intégration, la tâche ne doit pas être considérée comme terminée.

Une correction ou une procédure de récupération est engagée.

## 16. Critères non applicables et exceptions

Un critère non pertinent pour une tâche peut être déclaré non applicable avec une justification.

Une dérogation significative à un critère applicable doit être explicitement justifiée, approuvée et documentée.

Les critères non satisfaits ne doivent pas être présentés comme satisfaits.

Une dérogation ne peut pas autoriser le contournement :

- D'une obligation légale.
- D'une exigence indispensable applicable.
- D'un contrôle essentiel de sécurité.
- D'une condition indispensable à l'intégrité des données.

Les interventions urgentes suivent la [procédure de gestion des changements](gestion-changements.md).

Les vérifications ou documents différés doivent faire l'objet d'un suivi explicite.

## 17. Responsabilités

Le responsable du projet :

- Vérifie les critères applicables.
- Examine les preuves disponibles.
- Valide les éventuelles exceptions.
- Autorise l'intégration.
- Vérifie le résultat après intégration.
- Décide de la clôture de la tâche.

Les agents d'intelligence artificielle assistent ces activités sans se substituer à la décision humaine.

## 18. Amélioration continue

La Definition of Done est réévaluée pendant les revues de projet et lorsque des défauts récurrents sont identifiés.

Ses critères peuvent évoluer afin d'améliorer la qualité des productions et de réduire les procédures disproportionnées.

Les changements significatifs suivent les conventions de gestion des changements.

## 19. Documents associés

- [Méthodologie](methodologie.md)
- [Plan des livrables](plan-livrables.md)
- [Gestion des exigences](gestion-exigences.md)
- [Gestion des versions](gestion-versions.md)
- [Gestion des changements](gestion-changements.md)
- [Gestion des risques](gestion-risques.md)
- [Definition of Ready](definition-of-ready.md)

La stratégie Git, la stratégie de tests, les modèles de Pull Requests et les instructions permanentes des agents compléteront ce document au cours des prochaines étapes.