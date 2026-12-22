# Légalité et données personnelles

**[Phase B en préproduction](FIABILITE.md)** · Le brouillon local expire après sept jours. Les demandes de retrait sont conservées jusqu’à finalisation et les motifs de retrait des captures suivent la purge des journaux administratifs.

## Pages en place

- `/mentions-legales` : éditeur, contact, hébergement (Vercel, Supabase), propriété intellectuelle (Ankama, Dofindex), signalement, liens externes.
- `/confidentialite` : données collectées, finalités et bases légales, sous-traitants, durées, cookies techniques, droits RGPD (accès, rectification, portabilité, suppression, CNIL), sécurité, mineurs.
- `/cgu` : compte, contenus interdits, limites de publication, modération, propriété, responsabilité, modification des conditions.
- Le pied de page renvoie vers ces trois pages.
- La création de compte et la connexion se font uniquement avec Discord (OAuth via Supabase Auth) ; l’acceptation des CGU et de la politique de confidentialité est obligatoire avant de lancer Discord. Aucun mot de passe Dofight n’est créé.
- Depuis « Mon compte » : export autonome des données personnelles au format JSON (`/compte/export`, lien « Exporter mes données (JSON) ») et suppression définitive du compte Dofight (confirmation `SUPPRIMER` uniquement ; le compte Discord n’est pas supprimé).
- Chaque fiche combat permet de signaler un contenu (compte connecté requis).
- Cookies : cookies techniques de session Supabase uniquement sur les pages du site, sans mesure d’audience. Sur `/soutenir` uniquement, les contenus publicitaires tiers (iframe, bannière ou Google AdSense) et les services de cagnotte externes ne sont chargés qu’après accord explicite du visiteur (consentement versionné avec date en `localStorage`, retirable avec « Masquer les publicités ») ; la politique de confidentialité détaille Google AdSense (Google Ireland Limited / Google LLC), les cookies publicitaires Google, les finalités personnalisées/non personnalisées et le signal Consent Mode v2 (refusé par défaut, sans autorisation automatique au clic). `/ads.txt` déclare les éditeurs AdSense actifs.

## Éléments renseignés et éléments restants

Renseignés dans les pages :

- **Identité de l'éditeur** : Yatomi, dans `/mentions-legales` et `/confidentialite`.
- **Région d'hébergement Supabase** : Paris, France (Union européenne), dans `/mentions-legales`.
- **Durée de conservation des journaux d'administration** : 12 mois, dans `/confidentialite`. La fonction de purge est créée par `20261219002700_admin_audit_retention.sql` ; `20261219002800_admin_audit_retention_cron.sql` planifie son exécution quotidienne à 03:15 UTC avec pg_cron.
- **Sauvegardes** : copies quotidiennes chiffrées conservées 30 jours et copies hebdomadaires conservées environ trois mois (14 copies), décrites dans `/confidentialite` depuis le 21 décembre 2026. Elles sont stockées dans un stockage indépendant à accès restreint (clé de déchiffrement détenue uniquement par le propriétaire) et peuvent contenir des données supprimées depuis la copie ; elles ne servent pas au fonctionnement courant et une restauration exige de réappliquer les suppressions intervenues depuis la copie (voir `docs/SAUVEGARDES.md`).

L’adresse publique de contact définie par `LEGAL_CONTACT` dans `src/lib/legal.ts` est publiée sur les deux pages légales. Vérifier les informations supplémentaires à fournir si le statut de l’éditeur évolue.

## Sous-traitants et transferts

- **Vercel Inc.** (États-Unis) : hébergement, journaux techniques.
- **Supabase Inc.** : base de données, authentification, stockage.
- **Discord Inc.** : authentification OAuth et transmission des données de profil Discord à Supabase Auth (identifiant, pseudo, avatar ; Supabase reçoit par défaut le scope e-mail du provider Discord pour l’authentification, mais Dofight ne l’affiche ni ne l’utilise).
- Aucun prestataire d’e-mail transactionnel (SMTP) n’est utilisé par Dofight.
- Vérifier les clauses contractuelles types (CCT) des sous-traitants et les mentionner si nécessaire dans la politique.
- Dofindex : API images/Données, aucune donnée personnelle utilisateur envoyée à Dofindex par le serveur ; les images sont chargées par le navigateur du visiteur (adresse IP transmise à Dofindex comme pour tout contenu externe). YouTube/Dailymotion : iframe chargée uniquement sur les fiches vidéo.

## Points de conformité à surveiller

- **Atteinte à la vie privée / contenus illicites** : le signalement et la modération sont en place ; vérifier que les publications supprimées par un utilisateur ne réapparaissent pas (elles sont effacées).
- **Droit à l'effacement** : suppression du compte via `/compte` (publications, profil, bio/liens, favoris, suivis d'auteurs, notifications, contributions guides et filtres enregistrés supprimés par cascade, fichiers de captures supprimés, compte Auth supprimé). Les signalements rédigés par l'utilisateur sont anonymisés (`reporter_id` mis à null) et conservés pour l'historique de modération ; les signalements des autres utilisateurs sur ses publications sont supprimés avec elles (cascade). Les timecodes qu'il a laissés sur les combats d'autres auteurs sont anonymisés (`author_id` mis à null), ainsi que les validations qu'il a effectuées (`approved_by` mis à null). La suppression n'ajoute aucune entrée dans `admin_audit_log` (y compris quand un administrateur supprime son propre compte) ; les entrées antérieures du journal d'administration sont conservées 12 mois et peuvent contenir des copies de données (identifiants, lignes anciennes) issues des actions de modération. Les copies de sauvegarde chiffrées peuvent aussi contenir des données supprimées depuis la copie, pendant au plus 30 jours pour les copies quotidiennes et environ trois mois pour les copies hebdomadaires ; elles sont conservées dans un stockage indépendant à accès restreint et ne sont pas utilisées pour le service courant. La suppression d'un auteur suivi ou d'un combat notifié supprime aussi les suivis/notifications liés (cascade).
- **Droit à la portabilité** : l’utilisateur exporte lui-même ses données au format JSON depuis « Mon compte » (`/compte/export` : profil, publications avec participants, succès et captures, signalements, favoris, timecodes, suivis, notifications, contributions guides et filtres enregistrés). Les autres demandes s’exercent par écrit auprès de l’adresse de contact des mentions légales.
- **Page de soutien, liens et publicités** : `/soutenir` affiche des liens vers des services de cagnotte/soutien externes et, après accord du visiteur, des publicités de partenaires (iframe, bannière ou Google AdSense). Les contenus sont gérés par l’administrateur ; Dofight n’est pas responsable des pratiques des services tiers et renvoie vers leurs propres politiques. Aucun cookie publicitaire n’est posé par Dofight. Le consentement (version et date) est conservé localement dans le navigateur et peut être retiré à tout moment ; le signal Consent Mode v2 est refusé par défaut. **Avant toute activation d’AdSense pour l’EEE, le Royaume-Uni ou la Suisse**, configurer une CMP certifiée exigée par Google (Google AdSense Privacy & messaging ou prestataire IAB TCF certifié) et vérifier l’affichage/le refus des publicités. Le code bloque toute diffusion AdSense tant que `ADSENSE_CMP_CERTIFIED=true` n’est pas défini après cette configuration. La déclaration de l’éditeur dans `ads.txt` et la balise `google-adsense-account` sont générées dès que `ADSENSE_CLIENT` est valide, avant la diffusion.
- **Bio et liens publics** : facultatifs, affichés sur le profil public uniquement si l'auteur a au moins un combat publié ; liens limités à http(s), sans identifiants. Les conseils et ressources publiés sur les pages donjon/classe/succès sont publics et associés au pseudo de leur auteur ; leur suppression est possible par l'auteur ou un administrateur. Les auteurs suivis et notifications (nouveaux combats, modifications cruciales dont captures) sont privés (visibles par leur propriétaire uniquement) et ne sont pas publics.
- **Mineurs** : mention dans la politique ; pas de collecte d'âge.
- **Accessibilité numérique** : si l'éditeur est un service public/entreprise, obligations RGAA possibles ; sinon viser WCAG et tester les contrastes.
- **Cookies** : éviter tout ajout d'analytics non exempté sans bandeau de consentement. Pour la publicité dans l’EEE/UK/CH, une CMP certifiée IAB TCF est obligatoire en plus du bandeau local ; ne pas activer AdSense sans elle.
- **CGU** : prévoir une notification sur le site en cas de changement substantiel (mention déjà présente dans les CGU).

Les présentes notes ne constituent pas un avis juridique ; pour une exploitation publique à grande échelle ou commerciale, faire relire les pages par un professionnel.
