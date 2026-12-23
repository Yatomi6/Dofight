# Architecture et fichiers

```text
src/
  app.css                 imports des feuilles de style
  routes/                 pages, layouts, actions serveur et API
  hooks.server.ts         client Supabase par requête (locals.supabase), session, en-têtes de sécurité (CSP), handleError (journalisation et alerte des 5xx via monitoring.ts)
  env.ts                  variables d'environnement validées
  lib/
    catalogue.ts          schémas Zod, types, métadonnées de tri, formatage, PUBLIC_FIGHT_KINDS (client + serveur)
    community.ts          constantes/types des captures et timecodes (titres, statuts, groupement), limites
    imageCompression.ts   compression navigateur des captures en WebP (qualité 90 %, cible 1,5 Mo par image et budget total 3,5 Mo par envoi, redimensionnement léger si besoin) et formatage des tailles
    markdown.ts           rendu Markdown complet et sûr (markdown-it + markdown-it-task-lists, HTML brut désactivé, titres classés md-h1 à md-h6) et timecodes cliquables
    reports.ts            motifs de signalement (13), cibles multi-types, libellés, compatibilité anciens motifs
    moderation.ts         schémas et libellés des demandes de retrait, sanctions et statuts de modération
    legal.ts              constantes légales, versions datées des CGU et des règles des records, durées de conservation
    externalLink.ts       validation des liens externes (http(s), sans identifiants, sans localhost ni raccourcisseurs)
    debounce.ts           minuteur annulable partagé (recherches instantanées, préchargements)
    libraryFilters.ts     état/URL canonique et helpers purs de la bibliothèque (bornes, tris, cache)
    publicationDraft.ts   lecture/écriture validée du brouillon local de publication
    profile.ts            validation bio/liens du profil public (http(s), 5 liens max) et helpers d’avatar Discord (URL sûre, repli, taille)
    follows.ts            libellés des changements notifiés et résumé des notifications
    explore.ts            critères des meilleurs combats, périodes du palmarès, options du graphique, schémas
    guides.ts             validation des conseils et ressources communautaires
    limits.ts             constantes de limites anti-spam partagées (guides, timecodes, signalements, publications)
    navigation.ts         safeNextPath et loginHref (retour contextuel sûr après connexion, sans boucle ni cible externe)
    audit.ts              formatage lisible du journal d’administration (actions, tables, références, champs modifiés)
    catalogueImages.ts    validation des URL d’images du catalogue sur les hôtes autorisés par la CSP
    support.ts            schémas, limites et helpers des contenus de la page /soutenir (liens, publicités)
    badges.ts             schémas et helpers des badges de donjon (records généraux et par classe)
    savedFilters.ts       schémas, limites et résumé lisible des filtres de bibliothèque enregistrés
    seo.ts                constantes SEO/Open Graph, normalisation de SITE_URL et troncature des descriptions
    actions.ts            actions Svelte (hideOnError)
    components/           AuthorAvatar, AuthorLink, FightRow, SearchCombobox, PublicationForm, ScreenshotManager, AdminSupportPanel, VideoPlayer (façade vidéo chargée après clic), GuideSearch, GuidePagination, BestFightList, DungeonBadges, GuideSection, TimelineChart, Seo.svelte, etc.
    styles/               base.css (variables CSS clair/sombre, layout, header), catalogue.css, pages.css, components.css (importés dans l'ordre par app.css)
    server/
      catalogue.ts        lectures publiques : vue fight_catalogue, RPC, classes, donjons (recherche et pagination), stats, favoris
      accountExport.ts    export JSON des données personnelles de l’utilisateur connecté (portabilité RGPD)
      community.ts        favoris, timecodes (lecture filtrée par statut), captures (upload/validation/suppression storage)
      publication.ts      lecture/validation du formulaire de publication (dont captures) et constantes de limites
      follows.ts          état de suivi, auteurs suivis (pagination complète), comptage des notifications non lues (count en base)
      explore.ts          meilleurs combats, palmarès, chronologie, pages classes/succès, sitemap guides
      guides.ts           lecture, ajout et suppression des conseils et ressources communautaires
      savedFilters.ts     liste, création (query canonique + résumé) et suppression des filtres enregistrés
      support.ts          lecture publique (actifs) et admin, enregistrement/suppression des liens et publicités
      badges.ts           lecture des badges d’un donjon (get_dungeon_badges) et de tous les badges (get_all_dungeon_badges), cache mémoire 30 s avec déduplication des appels, erreurs 503, rattachement aux combats
      admin.ts            getStaffRole, isAdmin, isModerator, requireAdmin, requireStaff, requireModerator
      adminData.ts        chargement paginé et validé (Zod) de /administration (publications, signalements multi-cibles, utilisateurs et sanctions, demandes de retrait, journal, soutien, modérateurs)
      moderation.ts       submitReport (multi-cibles), submitRemovalRequest, fetchOpenReport, traduction des erreurs de modération
      monitoring.ts       journalisation JSON des erreurs serveur 5xx et alerte webhook Discord optionnelle
      site.ts             résolution serveur de SITE_URL (repli DEFAULT_SITE_URL)
      rateLimit.ts        limitation de débit mémoire par IP des API publiques (429 + Retry-After)
  routes/
    +page.*               accueil (3 derniers combats + stats)
    +error.svelte         page 404/erreur personnalisée avec liens de retour
    robots.txt/           règles d'exploration dynamiques (SITE_URL) et lien vers le sitemap
    sitemap.xml/          plan du site dynamique (pages publiques, donjons, classes, succès, combats, auteurs, règles des records, retrait de contenu)
    combats/              bibliothèque paginée côté serveur + fiche combat
    publier/              formulaire de publication allégé
    compte/               espace utilisateur, export JSON (/compte/export), contributions aux guides, édition et suppression de ses publications
    connexion/            bouton unique « Continuer avec Discord » (OAuth Supabase, acceptation CGU versionnée, cookie de version)
    cgu/                  CGU versionnées, licence de diffusion, sanctions/recours et action d’acceptation
    retrait-contenu/      formulaire public de demande de retrait sans compte
    regles-records/       règles des records, badges et contestation
    auth/callback/        échange PKCE du code OAuth Discord (aucun OTP e-mail)
    auteurs/[id]/         profil auteur
    guides/               hub des pages guides (donjons, classes, succès, palmarès)
    donjons/              liste recherchable et paginée + page dédiée par donjon (badges et records, meilleurs combats, conseils, ressources)
    classes/              liste et page dédiée par classe (meilleurs combats, conseils, ressources)
    succes/               liste recherchable et page dédiée par succès (meilleurs combats, conseils, ressources)
    palmares/             palmarès des contributeurs (semaine, mois, année, tout temps)
    statistiques/         statistiques agrégées en base et graphique d’évolution des publications
    a-propos/             projet, sources et participation
    guides/analyser-un-combat/  guide pratique de lecture vidéo
    soutenir/             page publique de soutien : liens de cagnottes et publicités (après accord du visiteur)
    administration/       espace admin et modération (onglets restreints pour les modérateurs)
    api/                  API publique (voir § 5), dont `/api/combats/video-status` (oEmbed YouTube/Dailymotion, cache 5 min, private no-store)
static/og-image.png       image Open Graph 1200×630
tests/unit/               tests Vitest des filtres/tris, schémas et repli vide
tests/server/             tests Vitest des actions serveur et lectures (connexion Discord, publication, modification, donjons paginés, export)
tests/e2e/                tests Playwright (parcours, Supabase simulé, phase C confiance/modération, accessibilité, SEO, mobile)
supabase/migrations/      schéma, vues, RPC, RLS et données versionnés
docs/                     exploitation, sécurité, modération, authentification, légal, qualité, travailler
```
