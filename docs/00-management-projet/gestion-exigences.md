# Gestion des exigences — Dofight

**Statut :** Proposée

**Tâche associée :** G0.06

**Livrable :** LIV-005

## 1. Objectif

Ce document définit les conventions et procédures d'ingénierie des exigences appliquées au projet Dofight.

Il vise à garantir la qualité, la cohérence, la vérifiabilité, la priorisation et la traçabilité des spécifications du logiciel.

## 2. Catégories de spécification

Le projet distingue :

- Les besoins utilisateurs.
- Les acteurs.
- Les exigences fonctionnelles.
- Les exigences non fonctionnelles.
- Les règles métier.
- Les cas d'utilisation.
- Les critères d'acceptation.
- Les contraintes externes et techniques.

Les exigences fonctionnelles décrivent les comportements attendus du système.

Les exigences non fonctionnelles définissent les qualités et contraintes attendues.

Les règles métier définissent les obligations et restrictions propres au domaine fonctionnel.

Les cas d'utilisation décrivent les interactions entre les acteurs et le système.

## 3. Ingénierie des exigences

La gestion des exigences repose sur les activités suivantes :

1. Élicitation des besoins.
2. Analyse des besoins et contraintes.
3. Spécification des exigences.
4. Validation des spécifications.
5. Priorisation.
6. Planification.
7. Implémentation.
8. Vérification.
9. Livraison.
10. Gestion des évolutions.

Ces activités sont réalisées de manière itérative.

La validation consiste à vérifier l'adéquation des spécifications aux besoins.

La vérification consiste à contrôler la conformité du système aux spécifications.

## 4. Conventions d'identification

| Préfixe | Élément | Format |
|---|---|---|
| BES | Besoin | BES-XXX |
| ACT | Acteur | ACT-XXX |
| EF | Exigence fonctionnelle | EF-XXX |
| ENF | Exigence non fonctionnelle | ENF-XXX |
| RM | Règle métier | RM-XXX |
| CU | Cas d'utilisation | CU-XXX |
| CA | Critère d'acceptation | EF-XXX-CA-XX |
| TC | Cas de test | TC-XXX |
| LIV | Livrable | LIV-XXX |
| ADR | Décision architecturale | ADR-XXX |
| CR | Demande de changement | CR-XXX |
| RSK | Risque | RSK-XXX |

Les identifiants sont uniques et permanents dans leur catégorie.

La numérotation est indépendante de l'organisation des dossiers.

Les identifiants des éléments abandonnés ou remplacés ne sont pas réattribués.

Les critères d'acceptation sont identifiés relativement à leur exigence ou règle métier de rattachement.

## 5. Organisation documentaire

Les spécifications sont conservées dans le dossier docs/02-specifications/.

Les exigences fonctionnelles, exigences non fonctionnelles, règles métier et cas d'utilisation disposent de dossiers dédiés.

Chaque élément significatif possède un fichier Markdown individuel.

Les fichiers sont nommés selon la convention suivante :

IDENTIFIANT-nom-explicite.md

Chaque catégorie possède :

- Un registre central README.md.
- Un modèle de rédaction TEMPLATE.md.
- Des sous-dossiers thématiques lorsque nécessaire.

Le contenu détaillé d'une spécification est conservé dans son fichier de référence.

Les autres documents utilisent des références et des liens afin de limiter les duplications.

## 6. Qualité des exigences

Une exigence doit être :

- Nécessaire.
- Atomique.
- Précise.
- Non ambiguë.
- Complète.
- Cohérente.
- Réalisable.
- Vérifiable.
- Traçable.

Les principes SMART sont utilisés lorsque pertinents.

Une exigence fonctionnelle doit privilégier la description du comportement attendu plutôt que celle de son implémentation.

Une exigence non fonctionnelle mesurable doit préciser ses seuils, ses conditions de référence et sa méthode de vérification.

Les choix techniques significatifs sont justifiés dans les documents de conception et les ADR.

## 7. Contenu des spécifications

### 7.1. Exigences fonctionnelles

Une exigence fonctionnelle contient au minimum :

- Son identifiant et son intitulé.
- Son statut.
- Sa description.
- Sa justification.
- Son origine.
- Les acteurs concernés.
- Ses critères d'acceptation.
- Ses dépendances et références pertinentes.

### 7.2. Exigences non fonctionnelles

Une exigence non fonctionnelle contient au minimum :

- Son identifiant et son intitulé.
- Sa catégorie.
- Son statut.
- Sa description.
- Sa justification.
- Son origine.
- Ses critères d'acceptation.
- Sa méthode de vérification.
- Ses conditions de mesure lorsque pertinentes.

### 7.3. Règles métier

Une règle métier contient au minimum :

- Son identifiant et son intitulé.
- Son statut.
- Son énoncé.
- Sa justification.
- Son origine.
- Ses conditions d'application.
- Ses exceptions éventuelles.
- Ses exigences associées.
- Sa méthode de vérification.

### 7.4. Cas d'utilisation

Un cas d'utilisation contient au minimum :

- Son identifiant et son intitulé.
- Son objectif.
- Ses acteurs.
- Son déclencheur.
- Ses préconditions.
- Son scénario nominal.
- Ses scénarios alternatifs.
- Ses scénarios d'erreur.
- Ses postconditions.
- Ses exigences et règles métier associées.

Les modèles détaillés sont définis lors de la tâche G0.14.

## 8. Priorisation MoSCoW

Les exigences sont priorisées selon la méthode MoSCoW.

| Priorité | Définition |
|---|---|
| Must have | Indispensable à la livraison |
| Should have | Importante mais non bloquante |
| Could have | Souhaitable si les ressources le permettent |
| Won't have this time | Exclue du périmètre considéré |

La priorité est définie relativement à une version ou un objectif de réalisation.

Les fichiers de périmètre des versions constituent la référence des priorités MoSCoW.

Une exigence Must have doit être justifiée par son caractère indispensable.

La totalité des exigences Must have d'une version doit être satisfaite et vérifiée avant sa livraison.

La répartition indicative de l'effort disponible est la suivante :

- Must have : environ 60 % au maximum.
- Should have : environ 20 %.
- Could have : environ 20 %.

Cette répartition constitue un objectif de planification et non une obligation mathématique.

Les règles métier héritent du périmètre des fonctionnalités auxquelles elles s'appliquent.

Les obligations légales et les exigences de sécurité essentielles ne peuvent pas être rendues facultatives lorsqu'elles sont applicables.

## 9. Critères d'acceptation

Chaque exigence doit disposer de critères d'acceptation objectifs et vérifiables.

Les critères couvrent, selon la nature de l'exigence :

- Le fonctionnement nominal.
- Les scénarios alternatifs.
- Les erreurs.
- Les cas limites.
- Les permissions.
- Les contraintes d'intégrité.

La syntaxe Given/When/Then, ou son équivalent français, est utilisée lorsque pertinente.

L'utilisation d'un framework de tests BDD n'est pas imposée par cette convention.

## 10. Cycle de vie

### 10.1. Statut de spécification

Les statuts de spécification autorisés sont :

- Proposée.
- En analyse.
- Validée.
- Refusée.
- Remplacée.
- Abandonnée.

Une modification significative d'une exigence validée nécessite une nouvelle analyse.

### 10.2. Statut de réalisation

Les statuts de réalisation sont :

- Non planifiée.
- Planifiée.
- En cours.
- Implémentée.
- Vérifiée.
- Livrée.

Le statut de spécification est indépendant du statut de réalisation.

## 11. Gestion des références validées

Les ensembles de spécifications validés constituent des baselines.

Une baseline est identifiable à partir d'une référence Git et d'un compte rendu de validation.

La première baseline fonctionnelle est établie lors de la validation du jalon G2.

Les modifications ultérieures sont soumises aux procédures de gestion des changements.

## 12. Traçabilité

La traçabilité permet d'établir des relations entre :

- Les besoins.
- Les exigences.
- Les règles métier.
- Les cas d'utilisation.
- Les éléments de conception.
- Les décisions architecturales.
- Les issues GitHub.
- Les implémentations.
- Les tests.
- Les versions livrées.

La matrice de traçabilité est conservée dans docs/08-qualite/matrice-tracabilite.md.

Une première matrice est produite pendant la conception et actualisée durant le développement.

La traçabilité doit permettre de remonter d'un élément du logiciel jusqu'à son besoin ou sa contrainte d'origine.

## 13. Gestion des changements

Toute modification significative d'une exigence validée fait l'objet d'une analyse d'impact.

Cette analyse prend notamment en compte :

- Les besoins associés.
- Les autres exigences.
- Les règles métier.
- Les cas d'utilisation.
- Les modèles de données.
- L'architecture.
- Le code.
- Les tests.
- Le périmètre des versions.
- Les coûts et délais.

Les modifications sont traitées selon la procédure définie dans le document gestion-changements.md.

## 14. Indicateurs

Le projet peut suivre les indicateurs suivants :

- Taux de validation des exigences.
- Couverture des besoins.
- Couverture des exigences par les tests.
- Taux de vérification.
- Satisfaction des exigences Must have.
- Taux de livraison.

Les modalités de calcul et objectifs sont précisés progressivement en fonction du périmètre et des besoins de pilotage.

## 15. Responsabilités

Le responsable du projet assure la validation des exigences, des règles métier et des décisions de priorisation.

L'intelligence artificielle peut assister la rédaction, la recherche d'incohérences, l'identification des dépendances et la préparation des critères d'acceptation.

Elle ne peut pas valider ou modifier seule les spécifications de référence.

## 16. Références

- Agile Business Consortium : https://www.agilebusiness.org/resource/what-is-moscow-prioritization/
- Documentation Gherkin : https://cucumber.io/docs/gherkin/reference/