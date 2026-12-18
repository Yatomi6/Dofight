# Dofight

Bibliothèque communautaire de combats DOFUS. Dofight permet d’explorer des combats, de comparer les compositions et de consulter des stratégies adaptées à ses personnages.

**Site** — [dofight.vercel.app](https://dofight.vercel.app)

## Fonctionnalités

- Catalogue de combats, recherche par nom ou classe et filtres par type.
- Fiches de combat avec participants, niveau, durée et stratégie.
- Brouillon de publication associé à un combat du catalogue Supabase, avec validation serveur et sauvegarde locale.
- Statistiques calculées à partir des combats du catalogue.

La base Supabase contient le catalogue, les classes, boss et succès, ainsi que les profils. Les migrations incluent quatre combats fictifs signalés comme démonstration. La publication publique et la modération seront développées séparément.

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

## Supabase

Les migrations versionnées se trouvent dans `supabase/migrations/`. Appliquer les fichiers dans l’ordre au projet Supabase. Configurer `SUPABASE_URL` et `SUPABASE_PUBLISHABLE_KEY` dans `.env.local` et dans les variables du projet Vercel. Les clés anonymes et les variables fournies par l’intégration Vercel sont également prises en charge.

Configurer l’URL du site `https://dofight.vercel.app` et autoriser `/auth/callback` sur les URL de développement et de production dans les réglages Auth. Le fournisseur d’e-mail intégré est réservé aux tests avec les membres de l’équipe Supabase. Pour une inscription publique, configurer un fournisseur SMTP.

Les comptes sont gérés par Supabase Auth. Après inscription, un administrateur de la base peut attribuer le droit de gestion du catalogue en ajoutant l’identifiant du compte dans `public.admin_users`. Les autres utilisateurs disposent uniquement de leur profil et des lectures publiques du catalogue.

En l’absence de configuration Supabase, le site affiche le catalogue de démonstration local et désactive la connexion.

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
