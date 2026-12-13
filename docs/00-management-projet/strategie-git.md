# Stratégie Git — Dofight

**Statut** — Validée  
**Tâche** — G0.12  
**Livrable** — LIV-011

## 1. Objectif

Cette stratégie définit comment préparer, versionner, relire et intégrer un changement dans Dofight. Elle précise aussi comment conserver les références du projet et récupérer après une difficulté d’intégration.

## 2. Stratégie de branches

| Stratégie | Fonctionnement | Conséquence pour Dofight |
|---|---|---|
| GitHub Flow | Une branche principale, des branches de travail temporaires et une Pull Request par changement cohérent. | Associe chaque changement à une revue identifiable et demande peu de coordination. |
| Trunk-based development | Intégrations fréquentes dans le tronc, éventuellement via des branches de très courte durée. | Réduit la divergence entre travaux et repose sur des changements petits et des vérifications rapides. |
| Gitflow | Branches de développement et de publication organisées autour de plusieurs lignes de travail. | Facilite certains cycles de publication distincts, avec davantage de synchronisation entre branches. |

Dofight adopte une approche inspirée de GitHub Flow. `main` est la branche de référence. Une branche temporaire porte une tâche principale ou un ensemble de modifications qui se relisent et s’intègrent ensemble.

Cette organisation correspond au rythme actuel du projet et donne une trace à la revue personnelle exigée par la [Definition of Done](definition-of-done.md). Une branche permanente de maintenance peut être créée si une version publiée doit recevoir des correctifs pendant le développement de la suivante. La décision et les versions concernées sont alors documentées.

## 3. Nommage des branches

Utiliser la forme `préfixe/sujet`, avec un sujet court et descriptif en anglais. Séparer les mots du sujet par des tirets. Associer l’identifiant de la tâche ou du livrable à la Pull Request.

| Préfixe | Usage | Exemple |
|---|---|---|
| `docs/` | Documentation et procédures | `docs/git-strategy` |
| `feat/` | Fonctionnalité | `feat/filter-fights-by-class` |
| `fix/` | Correction d’une anomalie | `fix/exclude-private-publications` |
| `refactor/` | Réorganisation préservant les comportements attendus | `refactor/publication-search` |
| `test/` | Vérifications et tests | `test/publication-visibility` |
| `chore/` | Maintenance du dépôt ou de l’environnement | `chore/update-dev-dependencies` |
| `ci/` | Intégration continue | `ci/run-documentation-checks` |
| `research/` | Étude ou prototype exploratoire | `research/search-index-options` |

Les exemples de fonctionnalités illustrent le nommage. Leur périmètre sera défini dans les spécifications.

## 4. Conventions de commit

Utiliser des messages en anglais, selon la convention `type(scope): description`. Employer un verbe d’action et choisir un périmètre qui aide à retrouver la modification dans l’historique.

```text
docs(management): define git strategy
fix(search): exclude private publications
test(search): cover publication visibility
```

Un commit regroupe des modifications cohérentes. Par exemple, ajouter la stratégie Git et la référencer dans l’index de management peut former un seul commit. Une correction indépendante peut faire l’objet d’un commit distinct. Relire le contenu sélectionné avec `git diff --cached` avant chaque commit.

## 5. Parcours d’une Pull Request

1. Vérifier les conditions de la [Definition of Ready](definition-of-ready.md).
2. Actualiser `main` avec `git pull --ff-only`, puis créer ou reprendre la branche de travail appropriée.
3. Réaliser les modifications, exécuter les vérifications applicables et préparer les commits.
4. Comparer la branche à sa base avec `git diff main...HEAD`, puis la publier.
5. Ouvrir une Pull Request vers `main`. Renseigner l’objectif, les références de suivi, les changements, les vérifications effectuées et les points ouverts. Utiliser un brouillon si la revue doit commencer avant que la PR soit prête à fusionner.
6. Relire le diff, vérifier les critères applicables de la DoD avant fusion et obtenir l’autorisation du responsable du projet.
7. Fusionner, actualiser `main` localement et consigner la vérification dans l’issue liée. Regrouper les mises à jour du suivi Markdown au jalon si elles peuvent attendre.

Une modification significative apportée pendant la revue entraîne une nouvelle vérification des points concernés.

## 6. Modes de fusion

| Mode | Usage |
|---|---|
| **Squash and merge** | Choix par défaut pour une tâche cohérente. Le commit résultant représente l’ensemble de la PR sur `main`. |
| **Merge commit** | Adapté lorsque les commits intermédiaires ont une valeur durable et doivent rester visibles individuellement dans l’historique. |
| **Rebase and merge** | Possible lorsque les commits sont chacun utiles et qu’un historique linéaire est souhaité. Les commits rejoués reçoivent de nouveaux identifiants. |

Lors d’un squash, vérifier que le message du commit résultant décrit la modification et respecte la convention de messages. Après intégration, une branche temporaire peut être supprimée une fois son contenu vérifié sur `main` et la suppression autorisée.

## 7. Protection de `main`

Les changements ordinaires sont intégrés via une Pull Request après revue et autorisation humaine. Les contrôles applicables en échec sont traités avant fusion. Les pushs forcés et la suppression de `main` sont interdits.

Les protections à configurer sur GitHub doivent correspondre à ces règles. Leur état effectif se vérifie dans les réglages du dépôt. Les contrôles automatisés ne deviennent bloquants qu’une fois définis, configurés et vérifiables.

Si une modification intégrée doit être annulée, préparer une correction ou un commit d’annulation sur une branche dédiée, puis suivre le parcours de PR. Pour une annulation de commit de fusion, examiner quel parent représente la ligne principale avant de choisir la commande. Les interventions urgentes suivent la [gestion des changements](gestion-changements.md).

## 8. Mise à jour d’une branche et résolution des conflits

Lorsque `main` a avancé, actualiser les références distantes. Pour une branche de travail déjà publiée, fusionner `origin/main` dans la branche préserve l’historique partagé.

```bash
git status --short --branch
git fetch origin
git merge origin/main
```

Avant de lancer ces commandes, vérifier que la branche active est bien la branche de travail et que le répertoire est propre.

En cas de conflit :

1. Utiliser `git status` pour repérer les fichiers concernés.
2. Lire les deux changements et réconcilier leur intention. Par exemple, si deux tâches ajoutent des entrées différentes à l’index de management, conserver les deux entrées valides.
3. Supprimer les marqueurs de conflit après résolution, puis ajouter les fichiers résolus avec `git add`.
4. Relire `git diff --cached`, vérifier `git diff --cached --check` et répéter les contrôles affectés.
5. Terminer la fusion avec `git commit` si Git attend un commit, puis publier la branche.

Si la résolution doit être abandonnée alors que la fusion est encore en cours, `git merge --abort` permet de revenir à l’état précédant la tentative. Un rebase peut être envisagé pour réorganiser des commits locaux avant publication. La réécriture d’un historique publié exige une décision explicite et une coordination avec les personnes qui utilisent la branche.

## 9. Tags et références

La [gestion des versions](gestion-versions.md#7-gestion-des-références-git) définit les conventions `vX.Y.Z`, `vX.Y.Z-suffixe.N`, `baseline-domaine-vN` et `milestone-GN`.

Les versions officielles utilisent des tags Git annotés. Un tag de livraison identifie le commit effectivement retenu après validation de la livraison. Un tag de version publié ne doit pas être déplacé ni réutilisé. La fusion d’une PR dans `main` et la publication d’une version sont deux décisions distinctes.

## 10. Utilisation de Git par les agents IA

Un agent peut inspecter le dépôt, lire l’historique et les diffs, et exécuter les vérifications non destructives utiles. Avant toute modification autorisée, il vérifie la branche active, le staging et les modifications locales. Il préserve le travail existant.

Une autorisation explicite du responsable du projet est nécessaire pour modifier directement `main`, créer un commit, pousser une branche, fusionner une PR, supprimer une branche, déplacer ou supprimer un tag publié, réécrire un historique publié, forcer un push ou supprimer des modifications locales.

Le responsable conserve la décision de fusion, la revue personnelle et la vérification post-intégration.

## Documents associés

- [Méthodologie](methodologie.md)
- [Plan des livrables](plan-livrables.md)
- [Gestion des versions](gestion-versions.md)
- [Gestion des changements](gestion-changements.md)
- [Definition of Ready](definition-of-ready.md)
- [Definition of Done](definition-of-done.md)