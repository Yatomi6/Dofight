# Dofight

Bibliothèque communautaire de combats DOFUS. Dofight permet d’explorer des combats, de comparer les compositions et de consulter des stratégies adaptées à ses personnages.

**Site** — [dofight.vercel.app](https://dofight.vercel.app)

## Fonctionnalités

- Catalogue de combats, recherche par nom ou classe et filtres par type.
- Fiches de combat avec participants, niveau, durée et stratégie.
- Brouillon de publication enregistré dans le navigateur.
- Statistiques calculées à partir des combats du catalogue.

Le catalogue actuel utilise des données fictives de démonstration. La publication publique nécessite encore des comptes utilisateurs, une base de données et des contrôles de modération.

## Développement

Prérequis — Node.js 24 et npm.

```bash
npm ci
npm run dev
```

Le serveur de développement est disponible sur http://localhost:5173.

```bash
npm run check
npm run build
```

Le premier script vérifie les types et les composants Svelte. Le second génère l’application de production pour Vercel.

## Structure

```text
src/
  lib/          Données et ressources partagées
  routes/       Pages SvelteKit et chargement des données
  app.css       Styles communs et mise en page responsive
  app.html      Document HTML
```

La stack est composée de SvelteKit, TypeScript et Vite. Le projet utilise l’adaptateur Vercel officiel.

## Déploiement

Le projet Vercel s’appelle `dofight`. Depuis le répertoire du projet, après avoir ouvert une session Vercel et vérifié la cible :

```bash
npx vercel deploy --prod
```

Le code est actuellement déployé via la CLI Vercel. Les fichiers d’environnement locaux et le dossier `.vercel/` sont exclus de Git.

## Développement de fonctionnalités

Suivre les demandes dans les issues GitHub, avec une branche et une Pull Request par changement cohérent. Vérifier le comportement concerné, les types et la compilation avant intégration.

Les pages utilisent la largeur disponible, avec un espacement latéral compact et une adaptation aux petits écrans.

## Mentions

Dofight est un projet communautaire indépendant et non affilié à Ankama. DOFUS et les éléments de son univers restent la propriété de leurs ayants droit.
