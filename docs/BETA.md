# Bêta accompagnée Dofight

Document de travail pour le propriétaire, les testeurs et l’équipe de modération. Préparé le 23 décembre 2026 (branche `feat/phase-d`). Les validations humaines et les essais sur appareils physiques restent à effectuer : les cocher au fur et à mesure dans la fiche de suivi.

## 1. Objectifs de la bêta

- Vérifier que les trois missions principales sont réalisables **sans assistance** : trouver un combat adapté à son équipe, publier une stratégie, retrouver et corriger sa publication.
- Repérer les blocages d’authentification, de consultation, de publication et de modération avant l’ouverture publique.
- Confirmer qu’aucune perte de données, aucun accès indu et aucune faille de confidentialité n’est observable sur les parcours réels.
- Recueillir des retours exploitables (URL, appareil, étapes, attendu/observé) et corriger les anomalies avant d’élargir le groupe.

La bêta ne valide **jamais** la publicité (chantier distinct, phase H), ni un changement de domaine (phase F).

## 2. Prérequis techniques

### État vérifié localement le 23 décembre 2026

- Branche `feat/phase-d` créée depuis `feat/phase-c` (`9230a41`), qui contient les phases B et C.
- `npm run check` : 0 erreur, 0 avertissement.
- `npm run lint`, `npm run format:check` : réussis.
- `npm run test:unit` : 229 tests réussis.
- `npm run test:db` : 26 contrats PostgreSQL réussis sur cluster jetable local (migrations B et C `20261222000300` et `20261222000400` incluses).
- `npm run build`, `npm run audit:deps` : réussis.
- `npm run test:e2e` : Chromium et mobile tactile exécutés localement ; Firefox exécuté localement sur `cross-browser.spec.ts` ; WebKit configuré et installé par la CI (non exécutable sur le poste de développement faute de bibliothèques système `libicu74` et `libxml2`).
- Aucune vérification de ce document n’a été faite sur la base de production.

### Préproduction isolée (`wcdldapphstxvqbctgni`)

Le 23 décembre 2026, la branche `staging` et son alias Vercel ont été alignés sur `5b986ce`. Contrôles réussis sur la préproduction protégée : santé de la base, catalogue fictif, pages de règles et de retrait, stockage privé et inventaire sans anomalie. Revalider les points suivants avant toute invitation.

1. La branche `staging` déploie une révision qui contient les phases B **et** C (ou la branche `feat/phase-d` est déployée sur une préversion reliée au seul projet Supabase de préproduction).
2. Les migrations `20261222000000` à `20261222000400` sont appliquées dans l’ordre et `notify pgrst, 'reload schema';` a été exécuté.
3. `/api/health` répond `ok: true` et `database: "ok"` sur l’URL de préproduction, avec uniquement des contenus fictifs `[TEST]` / `[PRÉPRODUCTION]`.
4. Le bucket `fight-screenshots` est privé, `noindex` et la protection d’accès Vercel sont actives, aucune publicité ni alerte externe réelle n’est configurée.
5. Deux comptes Discord de test (auteur et second membre) et un compte de modération sont prêts, avec un accès opérateur pour rétablir les réglages.

Si un point manque, ne pas ouvrir la bêta : utiliser la checklist GO / NO GO (§ 16).

## 3. Conditions d’ouverture aux testeurs

- Inviter **5 à 10 participants** au maximum au départ, chacun avec un créneau et un canal de retour.
- Le site étant public, préciser que toute publication créée pendant la bêta est visible publiquement et peut être supprimée ou anonymisée à la demande.
- Essais réels **uniquement sur la préproduction isolée**. Ne jamais demander aux testeurs de tester la production ni de saisir des données personnelles réelles (captures avec e-mails, pseudos Discord privés, etc.).
- Accord écrit des testeurs pour réutiliser leur contenu et leurs retours ; conserver leurs captures expurgées dans un espace privé.
- Aucun test de charge ni injection de données massives : la base de préproduction reste fictive.

## 4. Profils recherchés (5 à 10 participants)

| Profil                                    | Nombre visé | Ce qui est attendu                                 |
| ----------------------------------------- | ----------- | -------------------------------------------------- |
| Débutant sur Dofight                      | 1 à 2       | Compréhension de la recherche et de la publication |
| Joueur solo / succès                      | 1 à 2       | Filtres, records, captures et équipement           |
| Joueur de groupe / donjon difficile       | 1 à 2       | Composition, pertinence des stratégies             |
| Créateur de contenu / rédacteur           | 2 à 3       | Qualité de la fiche, éditeur et modification       |
| Utilisateur mobile (iOS et Android)       | 2           | Confort tactile, clavier, envoi de captures        |
| Relais de modération bénévole (optionnel) | 1 à 2       | Signalements, sanctions simples, recours           |

Chaque profil doit couvrir au moins un appareil différent (§ 7).

## 5. Organisation de la modération

- **Responsable de modération** : examine les signalements, les demandes de retrait et décide des sanctions simples (avertissement, suspension 1 à 365 jours). Peut lever ses propres sanctions.
- **Remplaçant désigné** : reprend les mêmes décisions en l’absence du responsable ; l’administrateur reste joignable pour les bannissements définitifs, les rôles et la maintenance.
- **Canal de retrait urgent** : `/retrait-contenu` (sans compte, 5 demandes par e-mail et 24 h) et l’adresse de contact des mentions légales.
- **Délais cibles** : accuser réception d’un signalement ou d’une demande de retrait sous 24 h ouvrées ; retrait urgent sous 24 h ; décision de fond sous 3 jours.
- Consigner chaque décision dans le tableau de suivi des anomalies (§ 14) sans recopier de données personnelles.
- Tester un signalement, un masquage/rétablissement, une suspension et une levée avec un second compte **depuis une autre session** avant le lancement.

## 6. Instructions de connexion (à transmettre aux testeurs)

1. Ouvrir l’URL de préproduction fournie par le propriétaire (ne pas utiliser `dofight.vercel.app`).
2. Cliquer sur **Connexion**, lire et cocher l’acceptation des conditions générales, puis **Continuer avec Discord**.
3. Autoriser l’application Discord de test. Après le retour, le compte s’ouvre sur **Mon compte** (ou sur la page demandée si le test partait d’un lien profond).
4. Choisir un pseudo public unique dans **Mon compte** puis l’enregistrer.
5. Vérifier son avatar et ses liens publics sur **Voir mon profil public**.
6. En cas d’échec : revenir à **Connexion**. Un message rouge indique que Discord a refusé ou annulé la connexion ; réessayer. En cas de session expirée, se reconnecter : la page demandée est conservée.
7. Pour se déconnecter : bouton **Se déconnecter** en bas de **Mon compte**. Changer de compte : se déconnecter puis reconnecter un autre compte Discord dans une fenêtre de navigation privée.
8. Ne jamais partager son mot de passe Discord ni un jeton. Signaler tout comportement anormal via le canal de retour.

## 7. Scénarios de test

### Missions principales (sans démonstration préalable)

1. **Trouver un combat adapté à son équipe** : depuis l’accueil, utiliser la bibliothèque (classes, donjon, succès, fourchettes, tris), ouvrir une fiche, lire les timecodes, la vidéo (façade avant clic) et les captures, mettre en favori ou suivre l’auteur.
2. **Publier une stratégie** : depuis **Publier**, choisir un donjon, renseigner tours, durée, version, lien vidéo, succès, composition, équipement, description Markdown avec timecode et captures, vérifier le brouillon et la progression, publier, puis vérifier la fiche, la recherche et les notifications d’un abonné.
3. **Retrouver et corriger sa publication** : depuis **Mon compte**, ouvrir la publication, modifier un champ ou une capture, vérifier la fiche, puis supprimer une capture ou la publication.

### Parcours spécifiques à couvrir

- **Authentification** : lien profond vers une fiche puis connexion et retour ; refus Discord ; annulation ; session expirée puis reprise ; fournisseur indisponible (message clair, nouvelle tentative possible) ; déconnexion ; changement de compte dans un second navigateur.
- **Profil** : pseudo déjà pris (refus explicite), avatar absent ou modifié côté Discord, modification des liens publics, vérification par un visiteur anonyme.
- **Publication interrompue** : perte réseau en cours d’envoi, erreur de quota ou de taille, double clic, reprise sans doublon ni perte de saisie ; restauration du brouillon après fermeture ; brouillon invisible depuis un autre compte.
- **Communauté** : favoris, suivis, filtres enregistrés, notifications, proposition de timecode et de conseil acceptée puis refusée par l’auteur, permissions après rechargement.
- **Modération** : signalement par un second membre, traitement par le responsable (masquer, rétablir, retirer), suspension puis réactivation, effet vérifié depuis la session du membre, onglets restreints du modérateur.
- **Compte** : export JSON, suppression d’une publication avec captures, suppression définitive du compte, ancienne session refusée, réinscription avec un nouvel identifiant et isolation des anciennes données.
- **Consultation** : pages guides, statistiques, palmarès, pages juridiques, soutien, thèmes clair et sombre, mobile, clavier seul.

## 8. Checklist des appareils

Les tests automatisés en émulation (Chromium, Firefox, WebKit/CI, tailles 320 à 1440 px) **ne remplacent pas** un essai physique.

### Checklist réelle (à cocher après essai physique)

| Appareil / navigateur        | À vérifier                                                                                    | Résultat | Notes |
| ---------------------------- | --------------------------------------------------------------------------------------------- | -------- | ----- |
| iPhone + Safari              | Retour OAuth, clavier virtuel, sélection de fichiers, lecture vidéo, rotation, retour arrière | ☐        |       |
| Android + Chrome             | Connexion, filtres tactiles, compression, envoi multiple, reprise après perte réseau          | ☐        |       |
| Navigateur intégré Discord   | Ouverture d’un lien, connexion, retour, possibilité de continuer dans le navigateur système   | ☐        |       |
| Tablette                     | Mise en page intermédiaire, zoom, menus, lecteur et galerie                                   | ☐        |       |
| Safari macOS                 | Grille et filtres, publication, captures, export                                              | ☐        |       |
| Ordinateur Chrome et Firefox | Navigation clavier, recherche, édition, captures, export et modération                        | ☐        |       |
| Connexion lente / bloqueur   | Consultation, messages d’attente, consentement, absence de blocage global                     | ☐        |       |

### Points de contrôle par écran

- Aucun débordement horizontal ni zoom involontaire du clavier virtuel.
- Cibles tactiles d’au moins 36 px, menus et filtres utilisables au doigt.
- Saisie et brouillon conservés après erreur réseau, message d’attente visible.
- Retour à la position de défilement et aux filtres après retour arrière ou rechargement.
- Thèmes clair et sombre lisibles ; vidéo chargée seulement après clic ; aucune publicité avant accord.

## 9. Procédure de signalement des anomalies

1. Le testeur remplit la fiche de retour (§ 10) et fournit une capture expurgée (jamais de donnée personnelle).
2. Le propriétaire crée une ligne dans le tableau de suivi (§ 14) avec un identifiant `B-xx`.
3. Le responsable de modération ou le développeur reproduit l’anomalie sur la préproduction et consigne les étapes exactes.
4. Classer par gravité et fréquence (§ 11), attribuer un responsable et une échéance.
5. Corriger, vérifier localement (contrôles du projet et test ciblé), puis rejouer sur la préproduction avec le testeur.
6. Mettre à jour la ligne : statut, révision testée, date de validation.
7. Toute anomalie P0 ouverte arrête l’élargissement du groupe (voir § 13).

## 10. Modèle de fiche de retour

```text
Identifiant : B-__
Testeur / profil :
Date et heure (fuseau) :
Appareil et système :
Navigateur et version (ou navigateur intégré Discord) :
Réseau (wifi, 4G, lent, hors ligne) :
Thème : clair / sombre
URL ou écran concerné :
Étape de la mission : trouver / publier / corriger / autre
Étapes pour reproduire :
1.
2.
3.
Résultat attendu :
Résultat observé :
Reproductible : toujours / parfois / une fois
Gravité proposée : bloquant / majeur / mineur / suggestion
Capture expurgée : oui / non
Données de compte utilisées : compte de test n°__ uniquement
```

## 11. Classification des anomalies

| Gravité    | Définition                                                                                                       |
| ---------- | ---------------------------------------------------------------------------------------------------------------- |
| P0         | Perte de données, fuite ou accès indu, impossibilité de se connecter, publier ou consulter le parcours principal |
| P1         | Fonction majeure dégradée sans perte de données, contournement possible, confusion forte sur mobile              |
| P2         | Défaut mineur d’affichage, de libellé, de confort ou de performance hors parcours principal                      |
| Suggestion | Amélioration hors correctif urgent                                                                               |

| Fréquence observée | Traitement                                                           |
| ------------------ | -------------------------------------------------------------------- |
| Toujours           | Corriger avant de continuer les invitations                          |
| Souvent            | Corriger dans la bêta et rejouer le scénario affecté                 |
| Parfois            | Analyser les conditions réseau/appareil, ajouter un test si possible |
| Une fois           | Documenter, surveiller, corriger si reproductible                    |

## 12. Procédure de reproduction et de validation des corrections

- Reproduire avec des comptes de test dédiés sur la préproduction, noter la révision (commit ou déploiement Vercel).
- Ajouter ou compléter un test automatisé quand l’anomalie est reproductible (Vitest, contrat PostgreSQL ou Playwright avec mock local).
- Exécuter au minimum `npm run check`, `npm run build` et les tests ciblés ; avant une mise en préproduction, exécuter la vérification complète (§ 2).
- Redéployer sur la préproduction sans toucher à la production, vérifier `/api/health`, rejouer le scénario avec le testeur, puis cocher la ligne du tableau.
- Ne jamais valider une correction sur la seule base d’un test automatisé si le scénario initial était un essai physique ou Discord réel.

## 13. Critères de réussite

- Les trois missions sont réalisées sans assistance par au moins 80 % des participants, sur au moins deux appareils différents.
- Aucun problème P0 ouvert.
- Aucune perte de données, capture oubliée, publication orpheline ou accès à un contenu masqué n’est constaté.
- Le protocole Discord réel à deux membres et un responsable de modération est validé sur la préproduction.
- Les retours sont classés, traités ou reportés avec un motif et un responsable.
- Les testeurs confirment leur accord pour l’usage de leurs contenus ou ceux-ci sont supprimés.

## 14. Tableau de suivi des anomalies

| ID   | Date | Testeur | Appareil / navigateur | Gravité | Fréquence | Scénario | Statut | Responsable | Révision corrigée | Rejeu |
| ---- | ---- | ------- | --------------------- | ------- | --------- | -------- | ------ | ----------- | ----------------- | ----- |
| B-01 |      |         |                       |         |           |          | Ouvert |             |                   | ☐     |

Statuts : `Ouvert`, `Reproduit`, `Corrigé – local`, `Corrigé – préproduction`, `Validé testeur`, `Reporté`.

## 15. Modèle de message d’invitation Discord

```text
Bonjour ! Nous préparons l’ouverture de Dofight, une bibliothèque communautaire de combats DOFUS.
Nous cherchons 5 à 10 testeurs pour une bêta accompagnée sur une version de préproduction isolée.

Ce que nous te demandons : environ 45 minutes, sans préparation, sur l’appareil de ton choix (idéalement aussi ton téléphone).
Tu devras accomplir trois missions : trouver un combat adapté à ton équipe, publier une stratégie, puis retrouver et corriger ta publication.
Les contenus créés restent fictifs et visibles uniquement sur la préproduction.

Tu recevras le lien privé et les instructions de connexion Discord. Merci de ne pas partager le lien.
Pour participer, réponds-moi avec ton créneau préféré et ton appareil/navigateur utilisé.
Merci de ne pas publier de données personnelles dans les captures.
```

Ne rien envoyer avant validation du propriétaire.

## 16. Questionnaire de retour court

1. Sur 5, as-tu trouvé un combat adapté à ton équipe ? Qu’est-ce qui t’a gêné ?
2. As-tu réussi à publier une stratégie complète du premier coup ? Si non, à quelle étape ?
3. As-tu retrouvé et corrigé ta publication sans aide ? Comment ?
4. Un écran ou un bouton t’a-t-il semblé peu clair sur ton téléphone ?
5. As-tu rencontré une erreur, un temps d’attente long ou une perte de saisie ? Décris-la.
6. Te connecterais-tu avec Discord sans crainte ? Qu’est-ce qui te rassurerait ?
7. Recommanderais-tu Dofight à un autre joueur ? Pourquoi ?
8. Autre chose à signaler ?

## 17. Grille de validation par appareil et navigateur

| Scénario \ Appareil               | iPhone Safari | Android Chrome | Discord intégré | Tablette | Safari macOS | Chrome bureau | Firefox bureau |
| --------------------------------- | ------------- | -------------- | --------------- | -------- | ------------ | ------------- | -------------- |
| Connexion depuis un lien profond  | ☐             | ☐              | ☐               | ☐        | ☐            | ☐             | ☐              |
| Refus / session expirée / reprise | ☐             | ☐              | ☐               | ☐        | ☐            | ☐             | ☐              |
| Recherche et filtres              | ☐             | ☐              | ☐               | ☐        | ☐            | ☐             | ☐              |
| Fiche, vidéo après clic, captures | ☐             | ☐              | ☐               | ☐        | ☐            | ☐             | ☐              |
| Publication et brouillon          | ☐             | ☐              | ☐               | ☐        | ☐            | ☐             | ☐              |
| Envoi multiple de captures        | ☐             | ☐              | ☐               | ☐        | ☐            | ☐             | ☐              |
| Modification et suppression       | ☐             | ☐              | ☐               | ☐        | ☐            | ☐             | ☐              |
| Modération et sanctions           | ☐             | ☐              | ☐               | ☐        | ☐            | ☐             | ☐              |
| Export et suppression de compte   | ☐             | ☐              | ☐               | ☐        | ☐            | ☐             | ☐              |

## 18. Protocole de validation Discord réelle (préproduction isolée)

Ce protocole exige une intervention humaine. Aucun test avec le service OAuth simulé ne vaut validation réelle.

Préparation : deux membres Discord distincts (M1 auteur, M2 second membre), un responsable de modération, deux navigateurs ou appareils distincts, URL de préproduction, comptes exclusivement de test.

1. **Lien profond** : M1 ouvre un lien vers une fiche, clique sur Connexion, accepte les CGU, autorise Discord, revient sur la fiche et vérifie son pseudo/avatar.
2. **Refus et annulation** : M1 (ou M2) refuse l’autorisation puis annule la fenêtre ; le site affiche l’échec, aucune session n’est créée ; nouvelle tentative réussie.
3. **Session expirée** : supprimer la session Supabase de M1 côté opérateur (ou attendre l’expiration) ; recharger **Mon compte**, revenir à la connexion puis reprendre.
4. **Publication** : M1 publie un combat avec vidéo, version, succès, composition, équipement et deux captures ; vérifier fiche, recherche et notifications de M2 abonné.
5. **Communauté** : M2 ajoute un favori, suit M1, enregistre un filtre, propose un timecode et un conseil ; M1 accepte l’un et refuse l’autre ; M2 recharge et vérifie ses droits.
6. **Modération** : M2 signale le combat ; le responsable de modération traite, masque puis rétablit, suspend M1 ; vérifier l’effet depuis la session M1 ; lever la sanction.
7. **Compte** : M1 exporte ses données, supprime une publication avec captures, puis supprime son compte ; M2 vérifie que sa session reste valide ; M1 tente d’utiliser l’ancienne session (refus), se réinscrit et vérifie l’isolation.
8. **Connexion et appareils** : refaire les étapes critiques depuis le second appareil et noter chaque écart dans la fiche de retour.
9. Consigner : date, appareils, navigateurs, révision testée, résultat par étape, anomalies `B-xx` et référence des captures expurgées.
10. En cas de blocage, ne pas passer à l’étape suivante : ouvrir une anomalie P0 et appliquer la procédure de correction (§ 12).

## 19. Checklist de décision GO / NO GO

### GO

- [ ] Préproduction isolée vérifiée (§ 2) avec les migrations B et C et `/api/health` à `database: "ok"`.
- [ ] Contrôles du dépôt verts (`check`, `lint`, `format:check`, `build`, `test:coverage`, `test:db`, `audit:deps`, `test:e2e` et `git diff --check`).
- [ ] Protocole Discord réel validé à deux membres et un responsable de modération.
- [ ] Aucun P0 ouvert ; P1 restants documentés avec mesure compensatoire.
- [ ] Responsable de modération et remplaçant désignés ; boîte de contact testée.
- [ ] Rappel de confidentialité, instructions de connexion et message d’invitation relus.
- [ ] Sauvegarde de préproduction récente vérifiée avant les essais.
- [ ] Conditions humaines de la phase C traitées ou limitées (droits des visuels, réception de la boîte de contact).

### NO GO / report

- Migration non appliquée, préproduction pointant sur la production ou contenu non fictif visible.
- Aucune validation Discord réelle effectuée (seuls les mocks ont tourné).
- Un P0 ouvert : perte de données, accès indu, fuite, blocage d’authentification ou de publication.
- Responsable de modération absent sans remplaçant ou canal de retrait non suivi.
- Bouton d’arrêt : le propriétaire peut interrompre les invitations, figer les écritures en préproduction via les modes A4 et informer les testeurs.

## 20. Conditions d’arrêt ou de report

- Arrêt immédiat des invitations si un problème P0 est constaté ou suspecté (perte de données, accès à un contenu privé/masqué, impossibilité générale de se connecter ou de publier).
- Report si le taux de blocage d’une mission dépasse 20 % des participants ou si plus de trois anomalies P1 restent ouvertes sans correctif.
- Report si la préproduction ne peut pas être maintenue isolée ou si la surveillance des signalements ne peut pas être assurée pendant la période d’essai.
- Reprise après correction, rejeu du scénario par le testeur et mise à jour du tableau de suivi.
