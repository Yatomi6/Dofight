# Dofight

**La bibliothèque communautaire des combats DOFUS.**

## Présentation

Dofight est un projet d'application web communautaire consacré au partage, à la consultation et à l'analyse des combats réalisés par les joueurs de DOFUS.

La plateforme a pour ambition de centraliser les expériences de combat de donjons, de quêtes, et événementiels des joueurs afin de constituer une bibliothèque collaborative de stratégies, accessible à tous.

## Contexte et problématique

Les joueurs de DOFUS disposent de nombreuses ressources communautaires, notamment des guides, des simulateurs d'équipements, des forums et des vidéos.

Cependant, les informations relatives aux combats réellement effectués sont dispersées entre différentes plateformes. Il peut être difficile de trouver une stratégie correspondant précisément à sa classe, à son niveau, à ses équipements ou à sa composition d'équipe.

Dofight souhaite répondre à cette problématique en proposant une bibliothèque structurée de combats documentés par la communauté.

## Vision

Faire de Dofight une bibliothèque de référence permettant à chaque joueur de partager son expérience et de bénéficier des connaissances collectives, indépendamment de son niveau, de son expérience ou de sa manière de jouer.

## Objectifs

- Centraliser les combats réalisés par les joueurs.
- Faciliter la recherche de stratégies adaptées à leurs personnages.
- Permettre le partage des équipements et des caractéristiques utilisés.
- Associer les combats à des vidéos et à des explications textuelles.
- Valoriser les contributions de tous les joueurs.
- Produire des statistiques à partir des données communautaires.
- Préserver les connaissances malgré l'évolution du jeu.

## Public cible

Dofight s'adresse à l'ensemble des joueurs de DOFUS, notamment :

- Les joueurs débutants.
- Les joueurs expérimentés.
- Les joueurs monocomptes et multicomptes.
- Les amateurs de succès et de défis.
- Les créateurs de contenu.
- Les joueurs souhaitant partager leurs connaissances.

## Fonctionnalités envisagées

### Bibliothèque

- Catalogue des combats.
- Consultation des publications communautaires.
- Recherche textuelle et multicritère.
- Filtrage par version du jeu, combat, succès, nombre de personnages, classe, niveau, élément, stuff.

### Publications

- Description des combats réalisés.
- Présentation des participants.
- Équipements et caractéristiques des personnages.
- Références vers des vidéos hébergées sur des plateformes externes.
- Temps du combat.
- Description textuelle des stratégies employées.

### Communauté

- Comptes et profils utilisateurs.
- Gestion des personnages et équipements personnels.
- Favoris, votes et commentaires.
- Signalement et modération des publications.

### Analyse et statistiques

- Analyse des compositions d'équipe.
- Comparaison des performances observées.
- Statistiques communautaires.
- Recherche de combats adaptés aux caractéristiques des personnages.

Le périmètre définitif de ces fonctionnalités sera établi pendant la phase de spécification.

## Dimension pédagogique

Dofight constitue également un projet personnel d'ingénierie logicielle réalisé dans une démarche d'apprentissage et de professionnalisation.

Le projet mobilise notamment les domaines suivants :

- Gestion de projet.
- Ingénierie des exigences.
- Modélisation relationnelle des données.
- Architecture logicielle.
- Programmation web.
- Algorithmique et optimisation.
- Statistiques.
- Sécurité informatique.
- Qualité logicielle.
- Déploiement et exploitation.

Une attention particulière est accordée à la justification des décisions, à la compréhension du code, à la traçabilité des exigences et à la validation des fonctionnalités.

L'intelligence artificielle est utilisée comme outil d'assistance à la conception, au développement et à la vérification, sous supervision humaine.

## Méthodologie

Le développement repose sur une démarche progressive associant conception, implémentation, tests et validation.

Les pratiques envisagées comprennent notamment :

- La priorisation MoSCoW.
- La modélisation UML et relationnelle.
- Les Architecture Decision Records.
- La gestion des tâches et des livrables.
- La traçabilité des exigences.
- Les revues de code.
- Les tests automatisés.
- Le versionnement avec Git.

Ces pratiques seront formalisées dans la documentation de management du projet.

## Technologies

La première version utilise SvelteKit et TypeScript. Les données de démonstration sont définies dans `src/lib/fights.ts`. La persistance publique et l’authentification seront introduites au cours des prochaines étapes.

## Documentation

| Dossier | Description |
|---|---|
| [Management](docs/00-management-projet/) | Méthodologie, planification et pilotage |
| [Étude préalable](docs/01-etude-prealable/) | Contexte, besoins et faisabilité |
| [Spécifications](docs/02-specifications/) | Exigences et règles métier |
| [Étude technique](docs/03-etude-technique/) | Comparaison des technologies |
| [Base de données](docs/04-base-de-donnees/) | Modélisation des données |
| [Architecture](docs/05-architecture/) | Conception logicielle |
| [Interface](docs/06-interface/) | Conception UI et UX |
| [Algorithmique](docs/07-algorithmique/) | Étude des algorithmes |
| [Qualité](docs/08-qualite/) | Tests et validation |
| [Sécurité](docs/09-securite/) | Risques et protections |
| [Déploiement](docs/10-deploiement/) | Infrastructure et exploitation |
| [Évaluation](docs/11-evaluation/) | Résultats et bilan |
| [ADR](docs/adr/) | Décisions architecturales |
| [Journal](docs/journal/) | Suivi du développement |

## État du projet

Le projet dispose d’un premier prototype navigable, accessible en local.

L'avancement est disponible dans la [feuille de route](ROADMAP.md).

## Installation

Installer les dépendances avec `npm install`, puis démarrer le serveur de développement avec `npm run dev`.

Vérifier le code avec `npm run check` et construire l’application avec `npm run build`.

## Licence

À définir.

## Mentions

Dofight est un projet communautaire indépendant et non officiel.

Le projet n'est ni affilié à l'entreprise Ankama ni approuvé (pour l'instant :o) par celle-ci.

DOFUS et les éléments appartenant à son univers restent la propriété de leurs ayants droit.