# Travailler sur Dofight

Dofight est une bibliothèque communautaire de combats de donjon de DOFUS. Utiliser le français pour l’interface, les messages, la documentation et les commits. Le projet utilise SvelteKit 3, Svelte 5 avec runes, TypeScript, Vite et Supabase. Utiliser Node 24, comme la CI et le déploiement Vercel.

## Avant toute modification

1. Lire la demande et les consignes locales. Vérifier `git status -sb`, la branche et les changements existants. Préserver le travail de l’utilisateur, y compris les fichiers non suivis.
2. Repérer le parcours concerné, ses tests et la documentation utile dans le tableau ci-dessous. Pour une demande d’avis ou d’analyse seule, laisser le dépôt intact.
3. Vérifier les valeurs dans le code, les migrations et les tests. Corriger la documentation en cas d’écart. Conserver les règles de sécurité même si un exemple ancien les omet.

## Règles à préserver

- Ne jamais committer `.env.local`, `.vercel/`, jetons, secrets OAuth ou données personnelles. Ne jamais exposer de clé de service, de secret JWT, d’adresse utilisateur ou de compte de test dans les réponses, journaux ou documents.
- Ne jamais tester sur la base de production. Utiliser les mocks locaux, puis PostgreSQL jetable pour les contrats SQL. Les préversions Vercel restent sans base de production.
- Ne jamais modifier une migration déjà appliquée. Ajouter une migration ordonnée dans `supabase/migrations/`. Vérifier les règles SQL dans une transaction annulée avec `begin` et `rollback`. Suivre [la procédure d’exploitation](docs/EXPLOITATION.md) pour appliquer une migration et recharger le schéma PostgREST.
- Valider les paramètres et formulaires côté serveur avec Zod. Vérifier les rôles, appartenances, limites et écritures en base avec RLS, RPC et triggers. Garder `requireAdmin` et `public.is_admin()` pour l’administration et préserver le journal d’audit.
- Ne jamais ouvrir d’écriture directe sur `fights` aux utilisateurs. Créer et modifier via `create_fight` et `update_fight`. Conserver les droits par colonne de `profiles` et la synchronisation serveur des avatars.
- Authentification par Discord OAuth avec PKCE uniquement. Valider le retour avec `safeNextPath`. Garder les lectures publiques accessibles aux visiteurs. Sans configuration Supabase, désactiver les comptes et retourner des listes et statistiques vides, sans catalogue de démonstration.

## Où chercher

| Sujet                                           | Référence                                                                      |
| ----------------------------------------------- | ------------------------------------------------------------------------------ |
| Installation, objectifs, tâches                 | [README](README.md), [TODO](TODO.md), [cycle de travail](docs/TRAVAILLER.md)   |
| Arborescence et modules                         | [Architecture](docs/ARCHITECTURE.md), [visuels de DOFUS](docs/VISUELS.md)      |
| Tables, contraintes, vues, RPC                  | [Base de données](docs/DATABASE.md), [sécurité](docs/SECURITE.md)              |
| Recherche, publication, guides, compte          | [Fonctionnalités](docs/FONCTIONNALITES.md), [API](docs/API.md)                 |
| Discord, administration et signalements         | [Authentification](docs/AUTHENTIFICATION.md), [modération](docs/MODERATION.md) |
| Données personnelles, publicités et déploiement | [Légal](docs/LEGAL.md), [exploitation](docs/EXPLOITATION.md)                   |
| Accès, récupération et protection de `main`     | [Accès](docs/ACCES.md), [sauvegardes](docs/SAUVEGARDES.md)                     |
| Tests, accessibilité et mobile                  | [Qualité](docs/QUALITE.md), [CI](.github/workflows/ci.yml)                     |

## Conventions d’implémentation

- Réutiliser les composants de `src/lib/components/`, les types et schémas de `src/lib/catalogue.ts` et les modules métier existants. Importer les helpers serveur via `#lib/server/...`. Garder les secrets et les accès privilégiés hors du navigateur.
- Utiliser les helpers de `src/lib/server/catalogue.ts` et la vue `fight_catalogue` pour les pages publiques. PostgREST limite les réponses à 1 000 lignes. Paginer les lectures ou agréger en SQL. Ne jamais charger tout le catalogue de combats pour filtrer côté client.
- Conserver `PUBLIC_FIGHT_KINDS` et `isPublicFightKind()` comme référence des types publics. Toute extension doit aussi couvrir les fonctions SQL, les API et les actions communautaires. Maintenir les tris dans `fightSortOptions` et les URL canoniques dans les helpers partagés.
- Placer les styles communs dans `src/lib/styles/`. Garder `src/app.css` pour les imports. Respecter les thèmes clair et sombre, le mobile, la navigation clavier, le focus visible et les contrastes WCAG AA.
- Chaque page possède un seul `h1`, des libellés accessibles, des images avec alternatives pertinentes et un composant `Seo`. Préserver le lien d’évitement vers `main#contenu`. Synchroniser les attributs ARIA des contrôles dynamiques. Utiliser `noindex` sur les pages privées. Pour une nouvelle page publique, vérifier robots.txt, le sitemap, la canonical et les tests axe.
- Préserver la CSP à nonces. Les liens vers et depuis `/soutenir` rechargent le document pour isoler les scripts tiers. Aucun chargement publicitaire avant accord. Le choix local expire après 180 jours et n’accorde aucune finalité Google. Garder le verrou serveur `ADSENSE_CMP_CERTIFIED` jusqu’à configuration et vérification de la CMP certifiée.

## Vérifier et livrer

- Installer les dépendances avec `npm ci` si nécessaire. Démarrer avec `npm run dev`. Voir `.env.example` et `src/env.ts` pour les variables disponibles.
- Couvrir les changements de logique et les actions serveur avec Vitest, les parcours critiques avec Playwright. Vérifier la page ou l’API modifiée. Inspecter les écarts visuels avant de mettre à jour les captures de référence.
- Après modification applicative, exécuter `npm run check` (zéro erreur et avertissement), `npm test` puis `npm run build`. Vérifier `npm run lint` et `npm run format:check`. La CI contrôle aussi `npm run test:coverage`, `npm run audit:deps` et `npm run test:db`.
- Actualiser les documents concernés et le suivi dans `TODO.md`. Réserver ce fichier aux consignes durables. Garder les détails techniques dans les références du tableau.
- À chaque intervention qui modifie le dépôt, examiner le diff, exécuter `git diff --check` et résoudre les échecs avant publication. Inclure dans les commits tous les changements de la tâche, y compris les nouveaux fichiers, tests, migrations et documents. Préserver les modifications sans rapport avec la tâche.
- Pousser immédiatement chaque commit vérifié sur la branche de travail, sans attendre de demande séparée. Ne jamais forcer le push. Avant de conclure, vérifier avec `git status -sb` et `git ls-remote origin "refs/heads/$(git branch --show-current)"` que tous les changements de la tâche sont commités et que la branche distante pointe sur `HEAD`. Indiquer la branche et le dernier commit poussé ou, en cas de blocage, ce qui reste uniquement en local.
- La branche `main` est protégée depuis le 21 décembre 2026 (ruleset « Protéger main ») : ne jamais pousser directement, forcer ou supprimer `main`. Pour intégrer un changement, ouvrir une pull request, attendre les jobs `check` et `database` verts, relire la préversion Vercel, puis fusionner le seul commit validé (squash ou rebase). En cas de contrôle en échec, corriger la branche avant toute fusion.
- Sur `main`, vérifier le déploiement automatique du commit fusionné avant d’en lancer un autre. Si un déploiement manuel est nécessaire, utiliser `npx --no-install vercel deploy --prod --yes`. Contrôler [la santé en production](https://dofight.vercel.app/api/health) avec `ok: true` et `database: "ok"`, puis les pages modifiées. Signaler les limites des vérifications et tout blocage restant.

### Fusion obligatoire à chaque intervention

- Toute intervention qui modifie le dépôt, y compris la documentation, doit aller jusqu’à la fusion dans `main` sans attendre une demande supplémentaire. Après le push, ouvrir ou actualiser la pull request de la tâche et la suivre jusqu’à sa fusion. Un push ou une PR ouverte ne suffit pas pour déclarer la tâche livrée.
- Vérifier le périmètre du diff, les prérequis de mise en production, les jobs `check` et `database` et la préversion Vercel sur la dernière révision. Corriger les échecs et relancer les contrôles. Dès que tout est validé, fusionner la PR en respectant la protection de `main`.
- Confirmer la fusion sur `origin/main`, vérifier le déploiement et communiquer le lien de la PR et le commit intégré. Si un blocage persiste, laisser la PR ouverte, préciser la cause et l’action restante, puis reprendre la fusion dès que le blocage est levé. Ne jamais contourner les protections.
