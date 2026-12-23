# Dofight — Feuille de route avant l’ouverture à tous

**Point de départ du 21 décembre 2026 · révision `22c169e`**

**Phase C — 22 décembre 2026 · branche `feat/phase-c`** : implémentée, testée localement et migration appliquée sur la préproduction (`wcdldapphstxvqbctgni`). **Déployée en production le 23 décembre 2026.** Les confirmations humaines restantes sont signalées dans les cases non cochées et dans [DROITS.md](docs/DROITS.md).

**Phase D — 23 décembre 2026 · branche `feat/phase-d`** : préparation de la bêta accompagnée (229 tests unitaires/serveur, 26 contrats PostgreSQL, 115 tests navigateur dont Firefox et WebKit configuré en CI). Parcours automatisés multi-comptes (authentification, communauté, modération, sanctions, suppression et réinscription), matrice de tailles d’écran et compatibilité Firefox/WebKit (CI), compléments d’accessibilité (contrastes vérifiés par axe, focus, Échap, réduction des animations, zoom 200 %), corrections d’affichage mobile sur `/publier` et `/statistiques`, et document [BETA.md](docs/BETA.md) prêt à l’emploi. **Déployée en production le 23 décembre 2026.** Les essais réels Discord, sur appareils physiques et avec lecteurs d’écran restent à effectuer : les cases correspondantes restent décochées.

Dofight est déjà accessible sur [dofight.vercel.app](https://dofight.vercel.app). L’objectif est de pouvoir inviter largement la communauté DOFUS, protéger les contributions et garantir que les joueurs trouvent des combats utiles. La diffusion publicitaire fait l’objet d’une décision séparée.

**Commencer par A1, A2 et A3.** Isoler les essais, vérifier la récupération des accès et restaurer une sauvegarde avant de modifier les procédures de suppression. En parallèle, préparer les autorisations et recruter les premiers auteurs.

| Jalon                                    | Quand                      | Résultat attendu                                                                | Décision                                      |
| ---------------------------------------- | -------------------------- | ------------------------------------------------------------------------------- | --------------------------------------------- |
| [A — Environnements et récupération](#a) | Semaine 1                  | Préproduction isolée, accès de secours, restauration et retour arrière éprouvés | Autoriser les essais réels isolés             |
| [B — Fiabilité des données](#b)          | Semaine 1                  | Comptes, captures et brouillons fiables, incidents détectables                  | Autoriser les essais internes complets        |
| [C — Confiance et modération](#c)        | Semaines 1 et 2            | Règles claires, droits vérifiés, retrait effectif des contenus                  | Accepter les premières contributions externes |
| [D — Bêta](#d)                           | Semaine 2                  | Parcours réels validés et retours traités                                       | Élargir progressivement le groupe             |
| [E — Contenus et découverte](#e)         | Semaines 2 et 3            | Catalogue utile, recherche et publication compréhensibles                       | Préparer l’annonce                            |
| [F — Visibilité et capacité](#f)         | Semaine 3                  | Pages indexables utiles, charge maîtrisée, coûts surveillés                     | Fixer la capacité d’accueil                   |
| [G — Ouverture](#g)                      | Semaine 4                  | Version contrôlée, équipe disponible, procédure de repli prête                  | Annoncer, limiter ou reporter                 |
| [H — Publicité](#h)                      | Calendrier indépendant     | Hébergement, droits, consentement et examen Google validés                      | Activer ou laisser désactivé                  |
| [I — Suites](#i)                         | Après les premiers retours | Priorités revues à partir de l’usage réel                                       | Planifier la prochaine version                |

Le calendrier est indicatif. Prévoir environ 5 à 10 jours de travail technique pour la bêta et 12 à 20 jours au total pour le lancement, hors délais externes et rédaction. Réestimer après A3 et D4.

## Utiliser ce document

- **P0** bloque le jalon indiqué. Si un problème touche déjà les utilisateurs, limiter immédiatement la fonction concernée et organiser la correction.
- **P1** est recommandé avant l’annonce. Toute tâche reportée doit avoir un motif, un responsable, une mesure compensatoire et une échéance.
- **P2** peut attendre. Les étapes **PUB** conditionnent uniquement la publicité.
- Attribuer chaque étape à une personne. Une même personne peut tenir plusieurs rôles. Pour cocher une case, consigner la date, la révision, l’environnement et la preuve dans le ticket associé. Garder les preuves sensibles dans un espace privé.
- Les objectifs de contenu, délais de reprise et seuils de performance sont des propositions internes. Les réviser selon les résultats de la bêta. Les points juridiques sont à faire confirmer selon le statut de l’éditeur et les services réellement utilisés.
- Utiliser [TODO.md](TODO.md) pour le suivi des interventions et [AGENTS.md](AGENTS.md) pour les règles du dépôt. Actualiser cette feuille à chaque décision de lancement.

### Acquis à préserver

- [x] Accueil, bibliothèque filtrable, comptes Discord, publication, captures, guides, profils, badges et administration disponibles.
- [x] Pages À propos, Soutenir, guide d’analyse, CGU, mentions légales et confidentialité présentes. Contact public renseigné.
- [x] RLS, RPC de publication, contrôles serveur, CSP, journal d’administration et surveillance périodique en place.
- [x] Dernière vérification locale de l’interface réussie avec 229 tests unitaires et serveur, 26 tests PostgreSQL et 115 tests navigateur (phase D, 23 décembre 2026 ; Chromium, mobile tactile et Firefox en local, WebKit en CI). Les parcours connectés automatisés utilisent un service simulé ; aucun essai Discord réel ni appareil physique n’est inclus.
- [x] Restauration PostgreSQL locale documentée le 20 décembre. La récupération complète de Supabase Auth et des fichiers reste à démontrer.
- [x] Compte AdSense créé, site déclaré, identifiant éditeur configuré, balise et fichier `/ads.txt` servis. Diffusion désactivée.

<a name="a"></a>

## A — Environnements et récupération

### A1 · P0 · Séparer les données de test et la production

**Responsables — développement et exploitation.** Suivre [Exploitation](docs/EXPLOITATION.md) et [Authentification](docs/AUTHENTIFICATION.md).

- [x] Inventorier les destinations de `.env.local`, de Vercel Development, Preview et Production sans imprimer les secrets. La documentation indique que le développement peut encore pointer vers la production. Retirer cette liaison avant tout essai manuel. _(20 décembre 2026 : Production seule porte les variables de production ; Development et `.env.local` pointent vers `wcdldapphstxvqbctgni` ; Preview vide hors branche `staging`.)_
- [x] Créer un projet Supabase de préproduction distinct, une URL stable à accès restreint et une application Discord de test. Laisser les autres préversions sans base. Désactiver indexation, publicités et notifications externes réelles sur cet environnement. _(21 décembre 2026 — deux projets isolés, deux identifiants clients Discord différents, fournisseur activé sur le staging. La validation du retour reste en A1.4.)_
- [x] Appliquer les migrations dans l’ordre sur une base vierge. Vérifier les extensions, les fonctions, les politiques RLS, les droits de colonnes et le bucket `fight-screenshots`. Ajouter uniquement des données fictives identifiables, avec deux auteurs et un administrateur. _(20 décembre 2026 : projet de préproduction `wcdldapphstxvqbctgni`, 57 migrations, audit `supabase/audits/security.sql` sans anomalie, 20 tables RLS, bucket présent, seed `supabase/seeds/staging.sql` avec deux auteurs et un administrateur fictifs.)_
- [x] Configurer les deux retours Discord et Supabase en préproduction. Le 21 décembre 2026, parcours réel confirmé par le testeur, identité Discord, profil, publication et nouvelle connexion postérieure au combat constatés. Voir [Authentification](docs/AUTHENTIFICATION.md).
- [x] Vérifier séparément le mode sans configuration Supabase. Les listes sont vides et les comptes désactivés. _(20 décembre 2026, branche `staging` : build local sans variables Supabase, `/api/health` → `database: "disabled"`, `/combats` et `/statistiques` vides, `/connexion` sans bouton Discord.)_

**Avancement au 20 décembre 2026 (branche `staging`, commits `d47ecda` et `6d541bd`).** Projet `dofight-staging` (`wcdldapphstxvqbctgni`) créé avec sa branche `staging` protégée par Vercel Authentication et `noindex` ; migrations, audit sécurité et données fictives validés ; préversion vérifiée par `vercel curl` (`/api/health` → `database: "ok"`, seuls les contenus `[TEST]`/`[PRÉPRODUCTION]`, aucune publicité, aucune variable d’alerte externe). Le 21 décembre, les configurations OAuth des deux projets ont été comparées sans afficher les secrets.

**Validation.** Comparer les références de projets avant toute écriture. Vérifier que le site isolé affiche ses seuls contenus fictifs et que son API de santé indique une base opérationnelle. Une réponse HTTP 200 seule ne prouve pas l’isolation.

### A2 · P0 · Récupérer les accès et contrôler les déploiements

**Responsable — propriétaire du projet.**

- [ ] Recenser les accès GitHub, Vercel, Supabase, Discord, Google, messagerie et domaine éventuel. Activer la double authentification disponible et conserver les codes de secours hors dépôt. Retirer les identifiants internes inutiles des documents publics. _(21 décembre 2026 : recensement et checklist 2FA/codes de secours dans `docs/ACCES.md` ; UUID administrateur retirés des documents publics ; activation 2FA et stockage des codes à confirmer par le propriétaire.)_
- [x] Désigner un relais de confiance ou documenter une récupération indépendante du compte Discord principal. Exercer la procédure en préproduction, vérifier le journal puis retirer les privilèges temporaires. _(21 décembre 2026 — la voie indépendante par le propriétaire Supabase est documentée et l’exercice de promotion, audit et retrait a réussi sur données fictives. Un relais humain reste facultatif si le propriétaire peut accéder à Supabase sans Discord. Voir [Accès](docs/ACCES.md).)_
- [x] Sur GitHub, protéger `main` contre la suppression et les réécritures forcées. Exiger une demande de fusion et les jobs `check` et `database` de [la CI](.github/workflows/ci.yml). Adapter les règles de livraison d’AGENTS.md lorsque cette protection entre en vigueur. _(21 décembre 2026 : ruleset « Protéger main » actif, id `30081390` — suppression et force push interdits, historique linéaire, pull request obligatoire, contrôles `check` et `database` requis ; `AGENTS.md` adapté.)_
- [x] Vérifier le refus de fusion en cas d’échec. [PR nº 16](https://github.com/Yatomi6/Dofight/pull/16) fermée sans fusion, contrôle `check` en échec et `database` réussi.
- [x] Préversion relue et révision contrôlée. Les arbres Git du commit validé `d588497` et du commit fusionné `2830a98` sont identiques. Déploiements de référence conservés dans [Exploitation](docs/EXPLOITATION.md).

**Validation.** Un responsable peut récupérer l’administration après perte de son accès habituel et une version défaillante ne peut pas atteindre automatiquement le public.

### A3 · P0 · Restaurer les données et les fichiers

**Responsable — exploitation.** Dépend de A1. Voir [sauvegardes Supabase](https://supabase.com/docs/guides/platform/backups).

- [x] Relever dans Supabase la fréquence, la rétention, les possibilités de restauration à un instant donné et leur coût. Documenter séparément ce qui est couvert pour les tables, Auth, extensions, règles Storage et objets binaires. _(21 décembre 2026 — offre Free confirmée sur la ressource Vercel de production. Supabase ne liste aucune sauvegarde récupérable et indique un PITR désactivé.)_
- [x] Programmer une copie quotidienne chiffrée de la base et des fichiers Storage vers un emplacement indépendant à accès limité. Conserver un inventaire des chemins, tailles et empreintes pour établir la cohérence entre copie et base. _(21 décembre 2026 — minuteur systemd utilisateur actif vers 18 h 15 à Paris, destination S3 privée sur le poste, indépendante des hébergeurs. Première copie de production vérifiée. Le poste doit être disponible. Voir [Sauvegardes](docs/SAUVEGARDES.md).)_
- [x] Proposer 30 jours de conservation pour les copies quotidiennes et trois mois pour une copie hebdomadaire du catalogue. Valider ces durées avec la politique de suppression. Versionner la configuration sans secrets et alerter sur une sauvegarde absente ou incomplète. _(21 décembre 2026 : rétention 30 copies quotidiennes et 14 copies hebdomadaires configurée dans les scripts, `verify.sh` et alertes en place, conservation résiduelle ajoutée dans `/confidentialite` et `docs/LEGAL.md`.)_
- [x] Restaurer d’abord un jeu fictif complet dans un environnement jetable. Pour une restauration de secours de données réelles, utiliser un environnement dédié strictement isolé, sans envoi externe et sans exposition aux testeurs. Contrôler les comptes, rôles, politiques, relations, notifications et téléchargements de fichiers. _(21 décembre 2026 — restauration en PostgreSQL jetable depuis le stockage S3 local, un vrai fichier de staging restauré avec empreinte conforme, 21 tables publiques sous RLS et 65 politiques. Auth Discord réel reste en A1.4.)_
- [ ] Réappliquer les suppressions intervenues depuis la copie avant toute remise en service. Consigner les écarts et supprimer les copies temporaires après contrôle. Refaire l’exercice chaque mois. _(Procédure écrite et premier exercice daté du 21 décembre 2026 dans `docs/SAUVEGARDES.md` ; exercice mensuel récurrent à tenir.)_

**Validation.** Chronométrer la reprise. Objectifs proposés de moins de 4 h d’indisponibilité et de 24 h de perte maximale. Conserver un rapport daté couvrant aussi les fichiers et les droits d’accès.

**Avancement au 21 décembre 2026.** La clé privée hors dépôt correspond au destinataire GitHub. Le serveur S3 temporaire écoute uniquement sur le poste. Aucun secret distant supplémentaire requis pour ce mode. Contrôler la première échéance automatique, prévoir une copie de secours de la clé sur un autre support et renouveler l’exercice chaque mois. Une indisponibilité du poste peut dépasser l’objectif de 24 h.

### A4 · P0 · Répéter une maintenance et un retour arrière

**Responsables — développement et exploitation.** Dépend de A3.

- [x] Prévoir un message global et des modes de maintenance complète, lecture seule et suspension ciblée des inscriptions, publications, captures ou annonces. Faire respecter chaque restriction côté serveur et sur les écritures accessibles directement en base. _(21 décembre 2026 : `public.site_settings`, onglet « Site » de `/administration`, garde-fous serveur et base, migration `20261221000000_site_maintenance.sql` appliquée sur le staging ; scénarios vérifiés par `vercel curl` et tests PostgreSQL.)_
- [x] Déployer sur l’environnement isolé une version compatible avec l’ancien schéma puis le nouveau. Ajouter chaque modification SQL dans une nouvelle migration. Tester les droits dans une transaction annulée et recharger le schéma PostgREST selon la procédure d’exploitation. _(21 décembre 2026 : migration appliquée sur le staging avant le nouveau déploiement, ancienne version vérifiée compatible (santé et pages 200), tests PostgreSQL en transaction annulée, `notify pgrst, 'reload schema';` exécuté, audit sécurité sans anomalie.)_
- [x] Simuler une régression. Geler les écritures concernées, revenir au déploiement Vercel stable et vérifier sa compatibilité SQL. Si nécessaire, préparer une migration corrective. Un retour arrière Vercel ne restaure ni la base ni les fichiers. _(21 décembre 2026 : exercice staging réussi — gel `read_only`, bascule d’alias vers `dpl_HsrPtLZYR6d5nyBb62utWJZ7dTK8`, écriture refusée par la base (`SERVICE_READ_ONLY`), publication de test après réouverture, retour au déploiement A4 ; détail dans `docs/EXPLOITATION.md`.)_
- [x] Vérifier lecture, connexion et publication sur le staging. Le 21 décembre 2026, le testeur a confirmé la modification et la reconnexion. Les modes lecture seule, maintenance et quatre suspensions ont été contrôlés dans une transaction annulée. Les réglages initiaux ont été retrouvés. Rôles et relecture technique dans [Exploitation](docs/EXPLOITATION.md).

**Validation.** Un second lecteur peut suivre la procédure et retrouver les contributions créées entre les deux versions sans effacement aveugle.

**Livraison A4 du 21 décembre 2026.** [PR nº 17](https://github.com/Yatomi6/Dofight/pull/17) fusionnée après validation des deux jobs et de la préversion. Migration ciblée appliquée à 03 h 50 (Paris), schéma rechargé, mode normal et déploiement automatique contrôlés. Voir [le compte rendu](docs/EXPLOITATION.md). Les confirmations personnelles de récupération (A2) et le suivi périodique des sauvegardes (A3) restent ouverts.

<a name="b"></a>

## B — Fiabilité des données

**Point du 22 décembre 2026. Essais internes en préproduction.** Les trois migrations sont appliquées sur le projet isolé. Les contrôles techniques sont détaillés ci-dessous. Restent la validation sur deux appareils Discord réels, la confirmation des rotations et la réception humaine des alertes. Le stockage de préproduction est privé. Mise à jour du 23 décembre 2026. La bascule technique est réalisée. Les trois confirmations restent obligatoires avant la bêta. Voir [les scénarios, la matrice des permissions, les seuils et la procédure de bascule](docs/FIABILITE.md).

**Contrôles locaux réussis** · 206 tests unitaires et serveur, 18 contrats PostgreSQL, 88 tests Playwright, vérification Svelte sans erreur ni avertissement, compilation, lint et audit des dépendances. Les cases ouvertes incluent les validations partielles. Ne pas ouvrir à tous sur cette seule base.

### B1 · P0 · Rendre la suppression de compte récupérable

**Responsable — développement.** Dépend de A1 et A3. Examiner `src/routes/compte/+page.server.ts`, `src/lib/server/community.ts` et la RPC `delete_own_account`.

En préproduction, le retrait des combats précède le nettoyage Storage et la suppression Auth intervient en dernier. Deux comptes techniques distincts par exercice ont permis de tester le cas vide et deux combats avec trois fichiers, dont un orphelin. La reprise a restitué le même inventaire après refus de finalisation. [Supabase documente le blocage possible lorsqu’un utilisateur possède des objets Storage](https://supabase.com/docs/guides/auth/managing-user-data). Le test SQL local ne reproduit pas tout le service.

- [x] Reproduire sur la préproduction avec un compte sans capture, puis plusieurs combats, plusieurs captures et un fichier sans ligne métier. Distinguer une liste réellement vide d’une erreur de lecture.
- [x] Enregistrer une demande de suppression confirmée, limiter les nouvelles écritures et inventorier les objets possédés ainsi que les chemins référencés. Conserver un suivi minimal et protégé permettant la reprise.
- [x] Définir les étapes de retrait des contenus, de traitement des objets via Storage et de suppression Auth. Vérifier chaque résultat. Ne finaliser la suppression du propriétaire qu’après résolution de la propriété de ses fichiers. Éviter de perdre les références nécessaires si un service échoue.
- [x] Vérifier l’anonymisation sur les combats d’autrui et le refus d’écriture avec l’ancienne identité après suppression. Tester deux sessions simulées, la révocation de l’accès à l’export et la réinscription avec un nouvel identifiant.
- [ ] Confirmer le résultat avec Discord sur deux appareils physiques en utilisant uniquement un compte de test dédié. Sur le second, vérifier que l’export est refusé avant et après réinscription.
- [x] Tester refus Storage, interruption, relance et double demande. Afficher un statut en attente ou un échec explicite tant que la procédure reste incomplète.

**Validation.** Après reprise, aucun fichier oublié, compte actif, accès résiduel aux données privées ou suppression chez un autre auteur. Une seconde exécution ne cause aucun dommage.

### B2 · P0 · Fiabiliser la publication et les captures

La requête multipart de test avec 3 500 000 octets de fichiers reste sous 4 500 000 octets. Un octet supplémentaire de fichiers est refusé. Playwright simule un refus 413, un quota de stockage atteint puis un double clic sur la reprise. La saisie et les fichiers sont conservés et une seule transaction aboutit. PostgreSQL refuse aussi le treizième objet en attente. L’inventaire détecte les anomalies sans suppression automatique.

**Responsable — développement.** Examiner les actions de publication et d’édition, `community.ts`, `imageCompression.ts` et `ScreenshotManager.svelte`.

- [x] Vérifier signatures, formats, nombre de fichiers, poids unitaire et taille totale côté serveur. Mesurer la requête multipart complète autour du budget de 3,5 Mo et de la [limite de l’hébergement](https://vercel.com/docs/functions/limitations). Traiter les erreurs 413 sans perdre la saisie.
- [x] Préparer les nouveaux fichiers avant de remplacer les références existantes. Conserver les anciennes captures jusqu’à confirmation. Définir le sort d’un combat créé dont l’envoi échoue et éviter sa présentation comme publication complète.
- [x] Vérifier le nombre de lignes réellement modifiées et les résultats des compensations. Enregistrer les nettoyages à reprendre. Dédupliquer les soumissions et notifier les abonnés une seule fois après succès.
- [x] Afficher progression, erreur par fichier et action de reprise. Simuler perte du réseau au troisième fichier, quota atteint, suppression refusée, double clic et modification concurrente.
- [x] Comparer périodiquement les chemins référencés aux fichiers présents. Produire d’abord un rapport sans suppression. Exclure les envois en cours et les fichiers récents, faire valider les anomalies puis traiter les orphelins confirmés.

**Validation.** Après chaque incident simulé, l’ancienne version reste utilisable ou une reprise explicite est possible. Aucune réussite fictive, capture perdue ou notification en double.

### B3 · P0 · Rendre le retrait d’une image effectif

Le masquage seul laissait l’ancienne URL publique accessible (HTTP 200). Après propagation du passage en privé, ancienne URL et image masquée refusées (400), image republiée lisible (200), retrait final vérifié (400). Le relevé HTTP ne mesure pas tous les caches navigateur et CDN. Sur la préproduction déployée, la fiche et sa capture ont répondu ensemble 200, 404, 200 puis 404 lors de la publication, du masquage, de la republication et de la suppression. La route du site vérifie les droits à chaque lecture et interdit la mise en cache.

**Responsables — développement et modération.**

- [x] Reproduire la fuite sur le stockage public de test. Vérifier en Chromium déconnecté, avec le stockage privé de préproduction, le refus de l’ancienne URL, la fiche, le décodage de la miniature et l’en-tête `private, no-store` avant et après masquage, republication et suppression. Refaire le contrôle lors de la bascule pour les URL de production.
- [x] Choisir une stratégie garantissant le délai de retrait annoncé. Étudier un bucket privé avec contrôle d’accès et liens temporaires, ou une mise en quarantaine des fichiers retirés. Prévoir la migration des anciennes URL et l’expiration des caches.
- [x] Ajouter le retrait d’une capture isolée par un responsable habilité, avec motif et historique. Vérifier la republication autorisée et la suppression définitive.

**Validation.** Une ancienne URL ne donne plus accès à l’image après le délai défini. Les autres captures et les droits des auteurs restent intacts.

### B4 · P0 · Isoler les brouillons et vérifier l’export

Clé par compte en version 2, expiration à sept jours, suppression des brouillons sans propriétaire et action d’abandon. Le test d’export couvre 1 001 notifications. Le JSON fournit les chemins. Les images doivent être téléchargées depuis les combats avant retrait. Playwright a vérifié la déconnexion dans un autre onglet et la connexion d’un second compte simulé sans réapparition du texte.

**Responsable — développement.** Voir `PublicationForm.svelte`, `publicationDraft.ts` et `accountExport.ts`.

- [x] Remplacer la clé commune par une clé liée au compte, avec version et expiration. Ne jamais attribuer automatiquement un ancien brouillon sans propriétaire au compte suivant.
- [x] Prévoir abandon volontaire, nettoyage après succès, déconnexion et suppression. Gérer le stockage local indisponible. Expliquer les préférences et la conservation dans la politique de confidentialité.
- [x] Sur un navigateur partagé, créer un brouillon avec A, se déconnecter puis ouvrir le formulaire avec B. Tester aussi expiration, changement d’onglet et échec d’envoi.
- [x] Contrôler l’export JSON avec plusieurs pages de contributions. Préciser si les captures sont fournies sous forme de chemins ou de fichiers et comment les récupérer avant suppression.

**Validation.** B ne voit aucune donnée de A. L’export ne contient que les données autorisées du demandeur.

### B5 · P0 · Contrôler les permissions et prévenir les abus

Les 40 premières tentatives ont réussi et la suivante a été refusée dans trois connexions PostgreSQL de préproduction partageant la même fenêtre. Deux instances SvelteKit avec serveur Supabase simulé ont vérifié le 429 puis le retour à la normale. Les profils, repères vidéo, signalements et contributions des comptes suspendus sont contrôlés par la base. Les alertes Dependabot sont actives sans alerte ouverte au contrôle.

**Responsable — développement.** S’appuyer sur [Sécurité](docs/SECURITE.md), [Base de données](docs/DATABASE.md) et les tests PostgreSQL.

- [x] Construire une matrice visiteur, auteur, autre membre, membre suspendu, modérateur éventuel et administrateur. Vérifier lecture, écriture et suppression pour combats, captures, profils, favoris, suivis, guides, timecodes, signalements et administration.
- [x] Couvrir les contrôles serveur, RLS, droits par colonne, RPC, triggers et journal. Préserver les écritures de publication via RPC, le Markdown sans HTML brut, les validations Zod, les nonces CSP et les redirections internes sûres.
- [x] Vérifier les noms et la portée des variables Vercel et GitHub, les privilèges SQL, les journaux et les alertes de dépendances. Retirer les textes bruts des erreurs Supabase.
- [ ] Confirmer les dernières rotations des accès opérateur, Discord et base de données. Les dates de mise à jour des variables ne prouvent pas la révocation des anciennes clés.
- [x] Conserver les quotas SQL et compléter les compteurs en mémoire de `rateLimit.ts` par une limite partagée pour les opérations sensibles. Mesurer les tentatives par compte et les volumes de fichiers. Tester la réponse 429 et le retour à la normale sur plusieurs instances isolées.
- [x] Identifier les liens externes, afficher leur domaine, vérifier les attributs de sécurité et utiliser `ugc nofollow` lorsque pertinent. Prévoir signalement, blocage d’un domaine et vérification des vidéos privées ou supprimées. Réserver le CAPTCHA aux abus observés.

**Validation.** La matrice des permissions est couverte par des tests reproductibles. Les limites restent efficaces sur plusieurs instances sans bloquer un usage ordinaire.

### B6 · P0 · Détecter et traiter les incidents

Le contrôle privé du poste est actif toutes les quinze minutes. Un nettoyage fictif en attente depuis 25 heures a déclenché une réponse 503 sur la préproduction, puis 200 après résolution. Les notifications de test et de rétablissement ont été acceptées par le bureau. La dernière sauvegarde vérifiée contenait deux objets. Les dernières exécutions GitHub planifiées étaient espacées d’environ huit heures. [Relance manuelle réussie](https://github.com/Yatomi6/Dofight/actions/runs/50944217489). Le suivi local dépend du poste. La réception humaine, le relais et les préférences GitHub restent à confirmer.

**Responsable — exploitation.** Voir `src/lib/server/monitoring.ts` et [le workflow de disponibilité](.github/workflows/uptime.yml).

- [x] Limiter les alertes à la route générique, la méthode, le statut et une catégorie d’erreur. Configurer le contrôle privé local du poste.
- [ ] Désigner un destinataire de secours et vérifier le relais lorsque le poste est éteint.
- [x] Surveiller la santé, le déploiement, la recherche, la version des RPC, le caractère privé du stockage et le temps de réponse. Le poste contrôle l’âge et l’intégrité des sauvegardes.
- [ ] Confirmer les préférences et la réception des notifications GitHub. La cadence planifiée n’a pas été respectée et l’accès actuel ne permet pas de lire les préférences de notification.
- [x] Suivre les 5xx, les échecs OAuth, publication, suppression et nettoyage, les erreurs de déploiement et les quotas. Regrouper les alertes répétées. Associer une action et un responsable à chaque seuil.
- [x] Déclencher une erreur contrôlée sur l’environnement isolé, diagnostiquer et vérifier le retour à la normale. Consigner le résultat.
- [ ] Vérifier la réception humaine et le délai d’intervention du relais sur un exercice complet avec limitation du service concerné.

**Validation.** Une personne reçoit une alerte exploitable sans donnée sensible et sait appliquer A4. Documenter le délai de prise en charge.

<a name="c"></a>

## C — Confiance et modération

Statut du 22 décembre 2026 : **implémentée et testée** (branche `feat/phase-c`, migrations `20261222000300_confiance_moderation.sql` et `20261222000400_confiance_corrections.sql` appliquées et auditées en préproduction le 22 décembre 2026, puis installées en production le 23 décembre 2026). Preuves : `npm run check` 0 erreur/avertissement, 229 tests unitaires et serveur, 26 tests PostgreSQL, 92 tests Playwright, audit SQL de staging sans anomalie. Corrections d’audit : journal des retraits expurgé (nom, e-mail, lien, message, note interne), levée de sanction encadrée pour les modérateurs, source de rôle unique `current_staff_role()`, colonne `moderator` dans `admin_list_users()`, modération de profil (`moderate_profile`), page `/regles-records` alignée sur les RPC, limite de débit sur `video-status`, couverture E2E complétée. Les points nécessitant une décision ou une vérification humaine restent explicitement non cochés.

### C1 · P0 · Vérifier les droits et les informations publiques

**Responsable — éditeur.** Partir de [Légal](docs/LEGAL.md), [Visuels](docs/VISUELS.md), [Droits](docs/DROITS.md) et des pages `/mentions-legales`, `/cgu`, `/confidentialite`, `/a-propos` et `/soutenir`.

- [ ] Confirmer le statut de l’éditeur, les mentions applicables, l’identité du responsable de publication si nécessaire, les coordonnées de l’hébergeur et le caractère indépendant du site. Tester la réception sur la boîte publique et définir qui répond. _(Pages et coordonnées mises à jour et testées le 22 décembre 2026 ; la réception réelle de la boîte publique et le statut de l’éditeur restent à confirmer humainement.)_
- [ ] Inventorier marque DOFUS, graphismes Ankama, fichiers locaux et distants Dofindex, cartes, captures et vidéos. Pour chaque famille, consigner source, attribution, conditions de copie, redistribution et usage commercial. Obtenir les accords nécessaires, remplacer ou retirer ce qui reste incertain. _(Inventaire et restrictions consignés dans [DROITS.md](docs/DROITS.md) le 22 décembre 2026 ; les accords écrits Ankama/Dofindex restent à obtenir.)_
- [x] Corriger les formulations ambiguës des CGU, notamment « diffuser » ; définir les droits concédés (licence de diffusion, durée, retrait, liens externes, données de tiers, mineurs, sanctions, recours, fermeture). _(CGU réécrites et versionnées le 22 décembre 2026 ; relecture juridique toujours recommandée.)_
- [x] Dater et versionner les CGU ; associer la version et la date au compte après le retour OAuth ; tester refus, annulation et changement de version. _(Version `2026-12-22`, `terms_acceptances`, RPC `accept_terms`, cookie `dofight_oauth_terms`, bandeau de renouvellement, backfill des profils existants ; tests serveur et E2E.)_
- [x] Vérifier la destination, le bénéficiaire et les informations affichées par Ko-fi sans effectuer de paiement. _(Lien `https://ko-fi.com/dofight` vérifié sans paiement ; la page affiche « Thanon » et `dofight.github.io`, mention ajoutée dans `/soutenir`. Le bénéficiaire officiel et la destination des dons restent à confirmer par le propriétaire.)_

**Validation.** Les pages correspondent aux usages constatés. Un registre documente les autorisations et les restrictions ([DROITS.md](docs/DROITS.md)). Une demande de retrait peut être reçue sans connexion (`/retrait-contenu`).

### C2 · P0 · Vérifier la confidentialité et les services tiers

**Responsables — éditeur et développement.**

- [x] Relever pour Discord, Supabase Auth, base, Storage, Vercel, YouTube, Dailymotion, Google, Ko-fi, Dofindex et stockage navigateur les données transmises, finalités, base juridique, destinataires, transferts, durées et effacement. _(Registre des tiers dans `/confidentialite` et durées mises à jour le 22 décembre 2026 ; relecture juridique à faire.)_
- [x] Contrôler les autorisations Discord, l’avatar, les captures accessibles par URL, le thème, les brouillons, les journaux techniques et d’administration. Vérifier l’exécution réelle des purges prévues, y compris les anciennes valeurs du journal. _(Captures en bucket privé et brouillons locaux 7 jours depuis la phase B ; purge quotidienne étendue aux bannissements expirés, sanctions 12 mois, demandes traitées 6 mois/12 mois, journaux et captures modérées 12 mois, budgets 24 h ; nom, e-mail, lien, message et note interne des retraits exclus du journal ; test DB dédié.)_
- [x] Relever les connexions réseau et traceurs avant interaction, après lecture vidéo, refus, accord et retrait ; utiliser une façade locale et charger le lecteur après le choix. _(Façade `VideoPlayer.svelte` : aucune requête YouTube/Dailymotion/fichier avant clic ; vérification oEmbed côté serveur ; E2E « la vidéo reste une façade locale avant le clic puis se charge ». Une capture réseau manuelle dans un profil vierge sur la préproduction déployée reste recommandée.)_
- [x] Documenter le parcours d’accès, correction, export et suppression ; définir une vérification d’identité proportionnée et une procédure d’incident de confidentialité. _(Documenté dans `/confidentialite`, `/retrait-contenu`, `docs/LEGAL.md` et `docs/SECURITE.md` ; ne présenter comme actifs que les outils déployés.)_
- [ ] Faire relire selon le contexte de l’éditeur (CNIL, droit des personnes et traceurs). _(Relecture juridique humaine en attente.)_

**Validation.** La politique et les observations réseau concordent. Un visiteur peut refuser les usages facultatifs, revenir sur son choix et consulter les contenus sans ces services.

### C3 · P0 · Organiser le signalement, la sanction et le recours

**Responsable — modération.** Compléter [la procédure existante](docs/MODERATION.md). Dépend de A2 et B3.

- [x] Définir qui reçoit, examine, décide et réexamine un signalement ; prévoir un remplaçant et un canal de retrait urgent accessible sans compte avec URL du contenu, motif et contact de réponse. _(Rôles et procédure dans [MODERATION.md](docs/MODERATION.md) ; canal `/retrait-contenu` sans compte, 5 demandes par e-mail et 24 h. La désignation d’un remplaçant humain reste à confirmer.)_
- [x] Couvrir combats, captures, profils, pseudonymes, avatars, biographies, liens, conseils, ressources, timecodes et records avec des motifs adaptés (13 motifs). _(Signalements multi-cibles : combat, record, capture, timecode, profil, contribution de guide ; liens externes filtrés contre raccourcisseurs et localhost.)_
- [x] Prévoir avertissement, suspension temporaire avec échéance, suspension définitive et levée ; conserver motif et historique limité, informer la personne concernée sans révéler l’auteur du signalement et traiter une contestation. _(RPC `moderate_warn_user`, `moderate_suspend_user` 1–365 j, `moderate_ban_user` admin, `moderate_lift_user` ; table `user_sanctions` ; section « Sanctions et recours » dans `/compte` avec recours e-mail ; tests DB et E2E.)_
- [x] Créer un rôle de modération limité aux signalements, retraits, validations et sanctions autorisées ; réserver catalogue, publicité, gestion des rôles et administration sensible aux administrateurs ; vérifier les droits en base et sur le serveur. _(Table `moderator_users`, `is_moderator()`, `requireStaff`/`requireModerator`, onglets restreints, policies et grants vérifiés par tests DB et E2E.)_
- [x] Simuler un signalement, un retrait urgent, un recours et une réactivation ; contrôler les anciennes URL, résultats, favoris, caches, badges, notifications et contributions possibles d’un compte suspendu. _(E2E phase C : signalements record/profil, retrait sans compte, traitement admin, avertissement, suspension, réactivation, historique ; tests DB pour RLS, sanctions, retrait, purge. Contrôle visuel production après déploiement à faire.)_

**Validation.** Un retrait urgent aboutit et peut être audité. Le modérateur ne peut pas modifier le soutien ou les rôles. À défaut de rôle dédié, les opérations restent réservées à l’administrateur.

### C4 · P1 · Rendre les records compréhensibles et contestables

**Responsables — rédaction et modération.**

- [x] Publier un règlement accessible depuis les badges et expliquer chronométrage, tours, niveaux, solo, groupes, preuves, égalités et départage, comparé aux RPC des badges. _(Page publique `/regles-records` version `2026-12-22`, liée depuis les fiches combat, profils, donjons et pied de page, vérifiée par test unitaire et reflétant strictement les RPC de badges.)_
- [x] Distinguer une performance déclarée d’un record vérifié ; définir les preuves recevables, la contestation, le suivi des corrections et la détection des incohérences. _(Mention explicite sur `/regles-records` et les fiches ; signalement « record contesté » et « vidéo supprimée ou privée », vérification de disponibilité et retrait/masquage par la modération, jamais de mention « vérifié » sans contrôle.)_
- [x] Définir comment distinguer les records historiques de ceux de la version courante et préserver la version du combat d’origine. _(Tous les combats publiés d’un même donjon sont comparés sans filtrer version ni niveau ; version de jeu (`game_version` conservée) et niveau restent affichés sur chaque badge comme contexte. Les records de classe sont solo uniquement, avec trois badges distincts par classe (durée, niveau le plus bas, moins de tours) ; la page `/regles-records` reprend exactement les RPC `get_dungeon_badges` et `get_class_badges`.)_
- [x] Tester deux résultats à égalité, une correction, un masquage et une suppression ; contrôler les badges des fiches, profils, donjons, bibliothèque et palmarès après expiration du cache. _(Tests badges existants et tests DB/contrats ; cache 30 s réinitialisé après modération. Contrôle complémentaire en préproduction après déploiement à faire.)_

**Validation.** Chaque distinction est explicable à partir du règlement et des données publiées. Aucune mention « vérifié » sans contrôle réel.

<a name="d"></a>

## D — Bêta

### D1 · P0 · Valider une session Discord de bout en bout

**Responsables — développement et testeurs internes.** Dépend de A1, B1 à B5. Utiliser uniquement la préproduction et des comptes dédiés.

1. Partir d’un lien profond vers un combat puis vers une publication. Accepter les CGU, effectuer la connexion Discord réelle et vérifier le retour à l’endroit attendu. Refaire avec refus, annulation, session expirée et fournisseur indisponible.
2. Tester un pseudo déjà pris, un avatar absent, le changement de pseudo ou d’avatar Discord et la modification des liens publics. Contrôler les données effectivement reçues et celles visibles par un visiteur.
3. Publier un combat avec vidéo, version, succès, composition, équipement et captures. Modifier le combat, vérifier sa fiche, la recherche et les notifications.
4. Avec le second membre, ajouter un favori, suivre l’auteur, enregistrer un filtre, proposer un timecode et un conseil. Avec l’auteur, accepter puis refuser des propositions distinctes. Vérifier les droits et le retour après rechargement.
5. Signaler, traiter, masquer, rétablir et suspendre selon C3. Vérifier l’effet depuis une seconde session. Tester déconnexion et expiration sur deux appareils.
6. Exporter le compte, supprimer une publication puis le compte avec captures selon B1. Essayer de se réinscrire et documenter la conduite à tenir en cas de perte du compte Discord, sans contourner la vérification d’identité.

**Validation.** Cocher après un parcours complet et un parcours interrompu avec reprise. Consigner appareil, navigateur, révision, résultat et référence de toute anomalie.

**Avancement automatisé au 23 décembre 2026 (branche `feat/phase-d`).** `tests/e2e/phase-d.spec.ts` couvre dans deux contextes navigateur indépendants : connexion depuis un lien profond et retour sur la fiche, CGU obligatoires, refus et annulation Discord, fournisseur indisponible (503), session expirée puis reprise, déconnexion ; publication et interactions communautaires par un second membre (favori, suivi, filtre enregistré, propositions de timecode acceptées/refusées, signalement), rôle modérateur restreint, masquage/rétablissement vérifiés depuis l’autre session, suspension visible dans la session du membre puis levée, suppression du compte et révocation de la seule session concernée, réinscription isolée. Les parcours de publication, captures, brouillon, réseau dégradé et suppression complète restent couverts par `authenticated-journeys.spec.ts` avec le service simulé. **Aucun essai Discord réel n’est encore consigné** : voir le protocole dans [BETA.md](docs/BETA.md) et les prérequis de préproduction.

- [ ] Parcours réels validés par les deux membres et le responsable de modération.

### D2 · P0 · Vérifier les appareils et les connexions lentes

**Responsable — qualité.** Utiliser [la grille de qualité](docs/QUALITE.md). Pour chaque ligne, relever appareil, version, orientation, réseau, scénario et résultat.

| À valider                                | Scénarios minimum                                                                           |
| ---------------------------------------- | ------------------------------------------------------------------------------------------- |
| iPhone physique, Safari                  | Retour OAuth, clavier, sélection de fichiers, lecture vidéo, rotation, retour arrière       |
| Android physique, Chrome                 | Connexion, filtres tactiles, compression, envoi multiple, reprise après perte réseau        |
| Navigateur intégré Discord               | Ouverture d’un lien, connexion, retour, possibilité de continuer dans le navigateur système |
| Ordinateur Chrome et Firefox             | Navigation clavier, recherche, édition, captures, export et modération                      |
| Tablette et Safari macOS                 | Mise en page intermédiaire, zoom, menus, lecteur et galerie                                 |
| Connexion lente et bloqueur publicitaire | Consultation, messages d’attente, consentement, absence de blocage global                   |

- [ ] Vérifier sur les deux téléphones l’accueil, les filtres cumulés, la pagination, la galerie, les timecodes, le profil, le formulaire, la modification et la suppression. Refaire les écrans critiques en thèmes clair et sombre.
- [ ] Contrôler débordements, cibles tactiles, clavier virtuel, maintien de la saisie et retour à la position précédente. Rejouer les anomalies après correction.

**Avancement automatisé au 23 décembre 2026 (branche `feat/phase-d`).** `responsive.spec.ts` vérifie l’absence de débordement à 320, 360, 375, 390, 412, 768, 1024 et 1440 px sur les pages clés, sur toutes les pages publiques à 320, 768 et 1440 px, en paysage et à l’équivalent de 200 % de zoom. `cross-browser.spec.ts` s’exécute sous Chromium, Firefox et WebKit (CI) sur les pages publiques, axe, clavier, Échap et retour du focus. Défauts corrigés : formulaire de publication qui débordait sous 700 px (champs empilés, champs de durée qui reviennent à la ligne), grille de statistiques qui débordait à 320 px, Échap dans la recherche qui ne fermait pas la liste sous Firefox (`preventDefault`). L’émulation ne remplace pas les essais physiques ci-dessous.

**Validation.** Aucun blocage d’authentification, de consultation ou de publication sur les parcours prioritaires. Documenter les appareils non couverts et les solutions de repli.

### D3 · P1 · Compléter l’accessibilité manuelle

**Responsable — qualité.**

- [ ] Parcourir la recherche, les filtres, les dialogues, la galerie et la publication sans souris. Vérifier ordre du focus, focus visible, fermeture avec Échap et retour au déclencheur.
- [ ] Avec VoiceOver et TalkBack ou NVDA, contrôler les titres, libellés, erreurs, mises à jour des résultats, notifications, badges et alternatives des images. Les décorations doivent rester silencieuses.
- [ ] Tester zoom 200 %, réduction des animations, thèmes, survol, erreur et états désactivés. Vérifier que les couleurs ne portent jamais seules le sens. Compléter les tests axe et visuels.

**Avancement automatisé au 23 décembre 2026 (branche `feat/phase-d`).** `accessibility.spec.ts` couvre en plus `/regles-records` et `/retrait-contenu`, le focus clavier visible, et la réduction des animations (`prefers-reduced-motion`, règle CSS globale ajoutée dans `base.css`). Le zoom 200 % est couvert par `responsive.spec.ts` (640 px logiques). La combobox et le menu des tris ferment avec Échap et rendent le focus ; aucun dialogue modal personnalisé n’existe dans l’application (les panneaux sont des `details`/`summary` natifs). **Les essais VoiceOver, TalkBack et NVDA restent entièrement manuels** : voir la checklist de [BETA.md](docs/BETA.md).

**Validation.** Un joueur peut chercher et partager un combat au clavier et comprendre un échec au lecteur d’écran. Traiter tout blocage du parcours principal en P0.

### D4 · P0 · Organiser une bêta accompagnée

**Responsable — communauté.** Commencer après A à C et D1. Le site étant public, limiter d’abord les invitations et préciser où les contributions seront visibles. Une bêta réellement privée demande un accès restreint.

- [ ] Inviter 5 à 10 joueurs de profils variés, dont des débutants, spécialistes solo et succès, joueurs mobiles et 2 à 3 créateurs si possible. Identifier un ou deux relais de modération.
- [ ] Donner trois missions sans démonstration préalable. Trouver un combat adapté à son équipe, publier une stratégie puis retrouver et corriger sa publication. Observer où le joueur hésite ou abandonne.
- [ ] Recueillir les retours avec URL, appareil, étapes, résultat attendu et observé. Demander des captures expurgées. Classer chaque retour par gravité et fréquence puis attribuer sa correction.
- [ ] Refaire les scénarios corrigés avec les participants. Recueillir leur accord avant toute réutilisation de leur contenu. Garder les données fictives en préproduction.

**Préparation livrée le 23 décembre 2026 (branche `feat/phase-d`).** [BETA.md](docs/BETA.md) contient les objectifs, prérequis, profils, organisation de la modération, instructions de connexion, trois missions, scénarios, checklist appareils, procédure et fiche de retour, classification, suivi, message d’invitation Discord, questionnaire court, grille par appareil, protocole Discord réel et checklist GO / NO GO. Aucun message n’a été envoyé et aucun participant n’a été contacté.

**Validation.** Les missions sont réalisables sans assistance. Aucun problème ouvert de perte de données, confidentialité, accès indu ou blocage du parcours principal.

<a name="e"></a>

## E — Contenus et découverte

### E1 · P1 · Constituer un catalogue de départ

**Responsables — rédaction et communauté.** Le sitemap de l’audit comptait 2 combats, 1 auteur, 147 donjons, 20 classes et 504 succès. Actualiser ces mesures avant de décider. Une page de catalogue peut exister sans stratégie publiée.

| Indicateur              | Cible proposée avant annonce | Cible de suivi |
| ----------------------- | ---------------------------- | -------------- |
| Combats utiles          | 30 à 50                      | 200 ou plus    |
| Auteurs distincts       | 5 à 10                       | 50 ou plus     |
| Donjons avec combat     | 15 à 25                      | 75 ou plus     |
| Classes représentées    | 10 à 15                      | 20             |
| Guides rédigés          | 5 à 10                       | 30 ou plus     |
| Conseils communautaires | 20 ou plus                   | 100 ou plus    |

- [ ] Construire une grille donjon, niveau, classe, groupe, succès et version. Prioriser les recherches sans réponse et répartir les sujets entre auteurs.
- [ ] Varier solo, duo, équipe de quatre, bas et haut niveaux, niveau 200, équipements accessibles, classes peu représentées, records, succès difficiles et cumulés.
- [ ] Pour chaque combat, vérifier droit de publication, crédit, disponibilité de la vidéo, version, groupe, niveau, tours, durée et succès. Ajouter stratégie originale, placement, équipement, moments décisifs, erreurs et alternatives. Masquer toute donnée privée dans les captures.
- [ ] Compléter le guide d’analyse existant par des guides de préparation, premier donjon difficile, solo, duo, composition, placement, équipements, réduction des tours, publication et badges. Faire relire chaque guide par un autre joueur.
- [ ] Sur les statistiques, afficher les effectifs et signaler les petits échantillons. Vérifier la cohérence des compteurs avec les contenus visibles.

**Validation.** Échantillonner dix recherches représentatives, compter les réponses utiles et noter les manques. Si le catalogue reste trop étroit, cibler les invitations sur les donjons couverts et poursuivre les contributions avant l’annonce générale.

### E2 · P1 · Aider le joueur sans résultat

**Responsable — développement.**

- [ ] Pour un donjon vide, proposer « Publier le premier combat » avec donjon présélectionné, y compris après connexion. Pour un filtre sans résultat, montrer les critères actifs, leur retrait individuel et la réinitialisation.
- [ ] Proposer explicitement composition partielle, autres versions ou combats voisins, sans modifier la recherche à l’insu du joueur. Distinguer absence de contenu, chargement et erreur réseau avec reprise.
- [ ] Donner accès depuis l’accueil à la recherche, aux derniers combats, aux guides et à la contribution. Tester des accès rapides solo, duo, succès, records et classes. Éviter les sections vides ou redondantes.

**Validation.** Zéro résultat, catalogue vide et panne réseau conduisent chacun à une action pertinente. Retour arrière, lien partagé et rechargement préservent les critères.

### E3 · P1 · Simplifier la publication et maintenir la version du jeu

**Responsables — développement et rédaction.**

- [ ] Proposer un exemple et un modèle facultatif avec préparation, équipement, placement, déroulement, points clés, erreurs et alternatives. Ajouter aperçu Markdown et vidéo, détection des vidéos indisponibles ou non intégrables et aperçu des captures.
- [ ] Afficher sauvegarde du brouillon, progression, confirmation avant abandon d’une modification, confirmation finale et partage du lien. Étudier la duplication d’un ancien combat en exigeant une relecture des valeurs.
- [ ] À chaque mise à jour de DOFUS, vérifier la source de version et actualiser `src/lib/gameVersion.ts`. Nommer un responsable. Étudier la gestion depuis l’administration avec validation et historique.
- [ ] Distinguer version originale, version inconnue et stratégie confirmée sur une version récente. Permettre le signalement d’un contenu obsolète et relier les règles de classement à C4.

**Validation.** Un nouvel auteur termine sa première publication, sait si elle est enregistrée et peut la partager. La mise à jour du jeu ne réécrit aucun combat historique.

### E4 · P1 · Évaluer la recherche globale et l’exploration

**Responsables — produit et développement.**

- [ ] Prototyper une recherche commune par donjon, boss, classe, succès, combat, auteur et guide. Grouper et limiter les résultats par catégorie. Réutiliser la combobox, l’annulation des requêtes et la recherche sans accents. Garder les requêtes paginées et les contenus masqués hors résultats.
- [ ] Tester clavier, tactile, raccourci facultatif Ctrl + K, erreurs réseau et liens directs. Comparer avec le parcours actuel sur les missions D4 avant de décider de l’intégration.
- [ ] Étudier les raccourcis vers combats similaires, rapides, récents, appréciés, accessibles ou détaillés, la sélection communautaire et la découverte aléatoire. Retenir ceux qui disposent de contenu.

**Validation.** Une recherche de boss conduit à la bonne fiche sur mobile et ordinateur. Reporter la recherche globale si les parcours existants donnent déjà satisfaction et inscrire la décision.

<a name="f"></a>

## F — Visibilité et capacité

### F1 · P1 · Choisir le domaine et contrôler le référencement

**Responsables — propriétaire et développement.**

- [ ] Décider avant la campagne de conserver le domaine actuel ou d’acquérir un domaine personnalisé. Vérifier disponibilité, coût de renouvellement, droits sur le nom et récupération des accès avant tout achat. Un domaine personnalisé reste facultatif.
- [ ] En cas de changement, préparer DNS, HTTPS, `SITE_URL`, retours OAuth exacts, redirections permanentes conservant chemins et paramètres, URL canoniques, sitemap, robots, liens publics, mentions légales, Search Console, AdSense et `ads.txt`. Conserver l’ancien domaine pendant la transition.
- [ ] Inventorier donjons, classes et succès sans combat, conseil ni texte utile. Enrichir les pages avec explications originales et liens pertinents. Réserver le sitemap aux pages indexables. Pour les fiches temporairement trop pauvres, étudier `noindex` jusqu’à enrichissement.
- [ ] Relire `Seo.svelte`, `src/lib/server/catalogue.ts` et les routes sitemap et robots. Distinguer filtres et véritables pages paginées, contrôler la canonical de la page 2 et utiliser la date de modification réelle si elle est disponible. Prévoir cache et découpage du sitemap lorsqu’il grossit.
- [ ] Vérifier titres, descriptions, fil d’Ariane, données structurées pertinentes, images Open Graph et aperçu Discord pour un donjon, une fiche, un record et un guide. Exclure comptes, administration et préproduction de l’indexation.
- [ ] Valider la propriété du site dans Google Search Console, envoyer le sitemap puis examiner les exclusions, erreurs et requêtes chaque semaine. Envisager Bing Webmaster Tools.

**Validation.** Les liens publics échantillonnés aboutissent en HTTPS sans boucle. Les pages proposées à l’indexation sont utiles, accessibles anonymement et cohérentes avec leur canonical.

### F2 · P1 · Mesurer la capacité et corriger les plafonds

**Responsables — développement et exploitation.** Utiliser une base jetable et des données synthétiques. Ne jamais lancer d’essai de charge sur la production ni sur des services tiers.

- [ ] Préparer successivement 100 combats et 50 comptes, 1 000 et 500, 10 000 et 5 000. Réserver le scénario 100 000 et 25 000 aux besoins de croissance. Fixer un plafond de coût, des conditions d’arrêt et la charge attendue pendant l’annonce.
- [ ] Mesurer à froid puis à chaud la recherche instantanée, les filtres combinés, statistiques, badges, profils, palmarès, administration, sitemap, envois concurrents et lecture des captures. Noter latence médiane et au 95e centile, erreurs, mémoire, connexions, trafic sortant et stockage.
- [ ] Tester 999, 1 000 et 1 001 lignes. Contrôler `admin_list_users`, `get_contributor_leaderboard`, le catalogue administrateur et la bibliothèque après 50 pages, retour et rechargement. Paginer en SQL avec ordre stable et vérifier totaux, doublons et omissions.
- [ ] Examiner les requêtes lentes avant d’ajouter des index, notamment `pg_trgm` et GIN si la recherche le justifie. Mesurer l’intérêt du cache des badges, du sitemap et des lectures anonymes. Ne jamais partager de réponse personnalisée entre comptes. Vérifier l’invalidation après modération.
- [ ] Contrôler Auth, bande passante, stockage, fonctions, base et facturation Vercel/Supabase. Définir alertes et mesures graduées, par exemple surveillance renforcée à 70 % et limitation des fonctions coûteuses à 90 % du budget choisi.

**Validation.** Joindre les mesures, le plus grand volume validé et les seuils de suspension de la campagne. Toute perte de données, fuite entre comptes ou saturation au trafic attendu devient P0.

### F3 · P1 · Contrôler l’interface et le poids des images

**Responsables — design et qualité.**

- [ ] Vérifier lisibilité du logo, favicon, accueil, cartes, états vides, chargement, erreur et 404. Garder les filtres et badges allégés ainsi que le graphique Statistiques. Conserver les visuels utiles à l’identification des boss, classes et succès.
- [ ] Réserver les dimensions des images, adapter les formats et résolutions, différer le hors-écran, éviter les doublons et prévoir un repli pour les fichiers distants indisponibles. Autoriser une copie locale ou un cache seulement après C1.
- [ ] Mesurer les pages importantes en mobile et bureau, clair et sombre. Comparer aux seuils de [qualité](docs/QUALITE.md). Examiner les différences visuelles avant toute mise à jour des références.

**Validation.** Aucun décalage gênant au chargement, navigation lisible à toutes les tailles et contrôles de performance Playwright réussis.

### F4 · P1 · Préparer la mesure d’usage et le suivi administratif

**Responsables — produit et exploitation.**

- [ ] Choisir une mesure minimale compatible avec C2. Définir le calcul de chaque indicateur, sa durée de conservation et les personnes autorisées. Éviter la conservation de recherches libres et d’identifiants inutiles.
- [ ] Suivre fréquentation, retours, appareils, nouveaux comptes et contributeurs, combats par semaine, recherches infructueuses, donjons demandés, abandons, erreurs d’envoi, vidéos indisponibles et délais de modération.
- [ ] Préparer un relevé hebdomadaire ou un tableau de bord privé avec signalements, état du stockage, quotas, erreurs, dernière sauvegarde, version du jeu et donjons sans combat. Vérifier les permissions.

**Validation.** L’équipe peut expliquer une baisse de publications et identifier les trois besoins prioritaires de la semaine à partir de données agrégées.

<a name="g"></a>

## G — Ouverture

### G1 · P1 · Préparer la communication et l’assistance

**Responsable — communauté.**

- [ ] Préparer présentation courte et détaillée, captures bureau et mobile, démonstration, illustration, FAQ, canal de retour, contact partenariat et messages adaptés aux créateurs et aux communautés. Demander l’accord des responsables avant toute annonce externe.
- [ ] Si un serveur Discord est retenu, ouvrir accueil, règlement, annonces, demandes de combats, records, contributions, suggestions et bugs. Restreindre modération, incidents et alertes à l’équipe. Tester les permissions depuis un compte membre.
- [ ] Préparer le planning de présence du jour J, un message d’incident et une réponse type aux problèmes de connexion. Décider qui peut interrompre les invitations.
- [ ] Mettre à jour [TODO.md](TODO.md) et les documents d’exploitation, modération, qualité, sécurité et légal. Distinguer historique et tâches ouvertes. Documenter versions, incidents, sauvegardes, règles des records, catalogue, services externes et coûts. Utiliser les documents existants ou créer une fiche dédiée si nécessaire.

**Validation.** Chaque annonce renvoie vers un contenu disponible. Un nouveau joueur sait où commencer, demander de l’aide et signaler un problème.

### G2 · P0 · Valider la version candidate à J−2

**Responsable — développement.** Utiliser Node 24, un dépôt propre, les mocks Playwright et PostgreSQL jetable. Vérifier toute destination de base avant les commandes. Exécuter les contrôles depuis la racine.

```bash
git status -sb
git rev-parse HEAD
node --version
npm ci
npm run lint
npm run format:check
npm run check
npm test
npm run build
npm run test:coverage
npm run test:db
npm run audit:deps
git diff --check
```

- [ ] Arrêter à la première erreur. Corriger, rejouer les contrôles concernés puis vérifier la suite complète sur la même révision. Attendre zéro erreur et avertissement Svelte, compilation réussie, seuils de couverture et audit satisfaits, tests PostgreSQL et navigateur réussis.
- [ ] Vérifier les jobs GitHub `check` et `database`, les migrations en attente, l’absence de secrets dans les changements, les paramètres d’environnement et l’identifiant du déploiement de repli.
- [ ] Rejouer D1 et les parcours prioritaires D2 sur la version candidate isolée. Associer les liens des résultats au procès-verbal G3. Tout changement ultérieur impose de revalider ce qu’il affecte.

**Validation.** Les preuves portent sur la révision exacte à publier. Un test indisponible est signalé comme non vérifié.

### G3 · P0 · Prendre la décision à J−1

**Responsables — propriétaire, exploitation et modération.** Remplir une copie de cette fiche pour chaque tentative d’ouverture.

| Contrôle   | Critère de passage                                                                       | Preuve / responsable |
| ---------- | ---------------------------------------------------------------------------------------- | -------------------- |
| A1–A4      | Isolation, accès de secours, sauvegarde récupérable et retour arrière démontrés          | À remplir            |
| B1–B4      | Compte supprimable avec captures, reprise fiable, retrait vérifié et brouillons privés   | À remplir            |
| B5–B6      | Droits vérifiés, limites en place et alertes reçues                                      | À remplir            |
| C1–C3      | Droits documentés, confidentialité conforme aux usages, retrait et recours opérationnels | À remplir            |
| D1–D4      | Connexion, publication, mobile et bêta validés, aucun incident critique ouvert           | À remplir            |
| C4, E et F | Règles des records, contenu, découverte, référencement, trafic et coûts examinés         | À remplir            |
| G1–G2      | Assistance disponible, version exacte validée et plan de repli connu                     | À remplir            |
| H          | Publicité désactivée ou validation PUB complète                                          | À remplir            |

- [ ] Consigner date, révision, décisionnaire, volume d’invitations prévu, seuils d’arrêt et heure du prochain bilan.
- [ ] Pour chaque P1 restant, indiquer risque, mesure provisoire, responsable et date de correction.
- [ ] Choisir une seule décision. **Reporter** si un P0 manque ou si une atteinte aux données demeure possible. **Limiter les invitations** si le catalogue ou la capacité ne couvre qu’un groupe ciblé. **Ouvrir à tous** lorsque les P0 sont validés et les risques restants acceptés.

### G4 · P0 · Déployer et vérifier le jour J

**Responsable — exploitation.** Appliquer la décision G3. L’annonce peut concerner une version déjà en ligne.

1. Confirmer la dernière sauvegarde, la disponibilité des responsables et l’état initial du site. Éviter les changements sans rapport avec le lancement.
2. Si une nouvelle version est nécessaire, suivre [la procédure de déploiement](docs/EXPLOITATION.md). Vérifier la révision et le statut du déploiement automatique avant toute intervention manuelle. Éviter un déploiement en double.
3. Contrôler uniquement en lecture les pages publiques. Adapter le domaine si F1 l’a changé.

```bash
site=https://dofight.vercel.app
curl -fsS "$site/api/health"
for path in / /combats /guides /statistiques /connexion /a-propos /soutenir /robots.txt /sitemap.xml; do
  curl -fsS -o /dev/null -w "%{http_code} %{url_effective}\\n" "$site$path" || break
done
```

4. Exiger `ok: true` et `database: "ok"`, puis vérifier manuellement un combat public existant, ses images, un donjon, une classe, un auteur, les liens de contact et le mode publicitaire décidé. Examiner toute redirection inattendue, réponse vide ou erreur.
5. Commencer par un premier canal autorisé. Observer pendant 30 à 60 minutes les erreurs, latences, quotas, retours et signalements. Élargir uniquement si le service reste dans les limites définies en F2.

**Arrêt immédiat.** En cas de perte de données, exposition de contenu privé, impossibilité de modérer, panne de connexion ou dépassement des seuils convenus, suspendre les annonces, protéger les écritures concernées, appliquer A4 et informer les joueurs. Consigner l’incident et refaire G3 avant reprise.

- [ ] Noter révision en ligne, heure, résultats des contrôles, anomalies et décision d’élargissement.

### G5 · P1 · Assurer le suivi

- [ ] **J+1** — Vérifier sauvegarde nocturne, erreurs, temps de réponse, dépenses, signalements et difficultés de publication. Corriger les régressions urgentes.
- [ ] **J+7** — Réunir les retours, comparer les recherches sans réponse aux contributions, contrôler Search Console, les liens vidéo et les temps de modération. Publier les priorités retenues.
- [ ] **J+30** — Refaire la restauration, revoir accès, quotas, disponibilité des responsables, coût par mois et progression du catalogue. Réévaluer H et I.

<a name="h"></a>

## H — Publicité, décision séparée

**Responsable — éditeur.** En l’absence d’une validation complète, conserver la diffusion désactivée. Le lancement gratuit peut suivre G indépendamment.

### H1 · PUB · Confirmer l’hébergement et les droits

- [ ] Relever l’offre actuelle. L’audit indiquait Vercel Hobby. Comparer l’usage envisagé aux [conditions Vercel](https://vercel.com/legal/terms), y compris le soutien financier. Si nécessaire, obtenir une confirmation écrite, choisir une offre compatible ou préparer une migration chiffrée.
- [ ] Reprendre C1 pour la diffusion commerciale des images et contenus communautaires. Vérifier le statut de l’éditeur, les obligations liées aux revenus et les informations publiques avant activation.

**Validation.** Conserver la décision, les conditions applicables, le coût prévisionnel et les justificatifs. Ne pas engager d’abonnement sans décision du propriétaire.

### H2 · PUB · Vérifier le domaine et l’examen Google

- [ ] Comparer le domaine final, la balise éditeur dans le HTML et la ligne DIRECT de `/ads.txt` aux valeurs du compte. Vérifier une réponse publique lisible à la racine. Après changement de domaine, refaire la vérification.
- [ ] Dans AdSense, ouvrir Sites et contrôler séparément la propriété, la détection du fichier et le statut d’examen. Demander l’examen s’il manque après enrichissement du contenu. Dater le résultat et traiter les motifs précis d’un éventuel refus.
- [ ] Relire les [consignes de vérification](https://support.google.com/adsense/answer/7584263?hl=fr) et les [règles relatives à la valeur des contenus](https://support.google.com/publisherpolicies/answer/11112688?hl=fr). Les objectifs E1 ne garantissent aucune approbation.

**Validation.** L’état est confirmé dans le compte éditeur. La disponibilité du fichier seule ne suffit pas.

### H3 · PUB · Configurer le consentement, tester et limiter la diffusion

- [ ] Vérifier les [exigences Google sur les CMP certifiées](https://support.google.com/adsense/answer/13554116?hl=fr) pour les territoires visés. Configurer le message et le mécanisme de gestion du consentement dans AdSense. Vérifier que la CMP fonctionne même lorsque la publicité est bloquée.
- [ ] Créer un premier emplacement manuel pour `/soutenir`. Configurer `ADSENSE_SLOT` ou l’entrée d’administration prévue, sans doublon. Conserver les annonces automatiques désactivées. Écarter les pages vides, privées, juridiques, formulaires, fenêtres intrusives et zones proches des commandes vidéo.
- [ ] En environnement isolé avec annonces de test, vérifier visite initiale, refus, accord, retrait, expiration, CMP indisponible, bloqueur et navigation vers une autre page. Contrôler requêtes, stockage, signaux de consentement, CSP, mise en page mobile et absence de chargement prématuré.
- [ ] Actualiser la politique de confidentialité. Ne définir `ADSENSE_CMP_CERTIFIED=true` en production qu’après H1, H2 et validation de la CMP réelle. Cette variable déclare un état de configuration et ne recueille aucun consentement.
- [ ] Vérifier le rendu sans cliquer sur ses annonces ni encourager les visiteurs à le faire. Prévoir la désactivation immédiate via la configuration et le redéploiement vérifié. Réserver toute extension aux fins de guides ou de fiches riches après un bilan.

**Validation.** Un visiteur peut refuser ou retirer son accord et continuer à utiliser Dofight. En cas de doute, désactiver la diffusion, vérifier l’absence de chargement et documenter le problème.

<a name="i"></a>

## I — Améliorations après les premiers retours

Ces sujets P2 n’empêchent pas l’ouverture. Choisir les prochains travaux selon les résultats de G5.

| Besoin observé                    | Première étape                                                                                                                                    | Critère de réussite                                                        |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Demandes de combats sans réponse  | Prototyper une demande avec donjon, classes, succès, niveau, version, texte, vote « Moi aussi », responsable et état résolu                       | Un combat correspondant clôt la demande et avertit les abonnés volontaires |
| Difficulté à retrouver un contenu | Tester préférences de classe, donjons favoris, version, affichage compact, historique facultatif et gestion des brouillons                        | Préférences privées, modifiables et effaçables                             |
| Partage et lecture sur mobile     | Ajouter copie de lien et de timecode, partage natif, galerie agrandie au clavier et par balayage, retour à la position précédente et haut de page | Le lien rouvre le bon instant et le retour conserve la recherche           |
| Besoin de suivi                   | Étudier page de nouveautés, encart d’accueil, tableau de bord personnel, sessions, notifications et annonces Discord facultatives                 | Le joueur choisit ce qu’il suit et peut se désabonner                      |
| Maintenance difficile             | Mutualiser les suggestions et leur temporisation, surveiller les images distantes, documenter les mises à jour du catalogue et les dépendances    | Tests de recherche inchangés et procédure de mise à jour reproductible     |

**Hors périmètre du lancement.** Reporter l’application native, la messagerie, le forum, les commentaires complets, la boutique, les abonnements, la monnaie virtuelle, les niveaux de compte, les recommandations par IA, le simulateur, les quêtes et expéditions, la traduction complète, les notifications push, les fournisseurs de connexion supplémentaires et les refontes générales. Réexaminer uniquement avec un besoin démontré et une estimation de maintenance.
