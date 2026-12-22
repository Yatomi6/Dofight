<script lang="ts">
	import GameIcon from '#lib/components/GameIcon.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { LEGAL_CONTACT, LEGAL_EDITOR, LEGAL_LOG_RETENTION } from '#lib/legal.js';
</script>

<Seo title="Politique de confidentialité — Dofight" description="Politique de confidentialité et données personnelles de Dofight." />
<article class="panel legal-panel">
	<h1><GameIcon name="shield" size={38} />Politique de confidentialité</h1>
	<p>
		Cette politique explique quelles données personnelles Dofight collecte, pourquoi, combien de temps et quels droits tu as. Responsable du traitement : <strong>{LEGAL_EDITOR}</strong>. Tu peux écrire à <a class="muted-link" href={`mailto:${LEGAL_CONTACT}`}>{LEGAL_CONTACT}</a>.
	</p>
	<h2>Données collectées</h2>
	<ul>
		<li>
			<strong>Compte</strong> : identifiant technique du compte et données d’autorisation Discord transmises lors de la connexion via Discord OAuth (identifiant Discord, pseudo et avatar). Supabase Auth reçoit aussi l’adresse e-mail associée au compte Discord pour l’authentification ; Dofight ne l’affiche pas et ne l’utilise pas dans ses fonctionnalités.
		</li>
		<li>
			<strong>Profil</strong> : avatar Discord, pseudo, date de création, bio et liens personnalisés (facultatifs). L’avatar Discord, le pseudo, la date de création, la bio et les liens sont publics lorsque tu as au moins un combat publié ; tu peux suivre des auteurs et recevoir des notifications privées (nouveaux combats et modifications cruciales), visibles uniquement par toi. Tes filtres de bibliothèque
			enregistrés sont privés, visibles uniquement par toi.
		</li>
		<li>
			<strong>Publications</strong> : donjon, composition, niveaux, stuff, tours, durée, lien vidéo, description, succès, date de publication et statut de publication.
		</li>
		<li>
			<strong>Contributions et timecodes</strong> : conseils et ressources publiés sur les pages guides, timecodes proposés ou validés, filtres de bibliothèque enregistrés et captures d’écran jointes aux publications.
		</li>
		<li>
			<strong>Signalements</strong> : identifiant du combat signalé, motif, message, statut de traitement et identifiant du compte qui a signalé (conservé tant que ce compte existe, puis anonymisé à sa suppression).
		</li>
		<li><strong>Modération</strong> : motifs de suspension et journal des actions d’administration.</li>
		<li>
			<strong>Soutien et publicités</strong> : sur la page <a class="muted-link" data-sveltekit-reload href="/soutenir">/soutenir</a>, ton choix d’afficher ou de masquer les publicités, sa version et sa date sont enregistrés uniquement dans le stockage local de ton navigateur et ne sont pas envoyés à Dofight.
		</li>
	</ul>
	<h2>Finalités et bases légales</h2>
	<ul>
		<li>Fournir la bibliothèque de combats et les comptes : exécution du service demandé.</li>
		<li>Modérer les contenus, prévenir le spam et les abus : intérêt légitime à protéger le service et les utilisateurs.</li>
		<li>Conserver les journaux d’administration : intérêt légitime à la sécurité et à la traçabilité des actions.</li>
	</ul>
	<h2>Destinataires et sous-traitants</h2>
	<p>
		Les données sont traitées par Supabase Inc. (authentification et base de données) et Vercel Inc. (hébergement du site). La connexion et la création de compte passent par Discord OAuth : Discord Inc. transmet à Supabase Auth les données de profil et d’autorisation nécessaires. Les services de vidéo (YouTube, Dailymotion) reçoivent uniquement les informations nécessaires à l’affichage des
		vidéos. Sur la seule page <a class="muted-link" data-sveltekit-reload href="/soutenir"> /soutenir </a> et uniquement après ton accord, les partenaires publicitaires configurés par l’éditeur (notamment Google AdSense, exploité par Google Ireland Limited / Google LLC) ainsi que les services de cagnotte externes peuvent recevoir des données techniques (adresse IP, agent utilisateur, page de provenance,
		identifiants d’appareil ou de navigateur) et déposer ou lire des cookies lors du chargement d’une publicité ou de l’ouverture d’un lien. Google AdSense peut utiliser ces données pour afficher des publicités personnalisées ou non personnalisées et mesurer leur diffusion ; pour l’Espace économique européen, le Royaume-Uni et la Suisse, les préférences Google sont gérées par une plateforme de gestion
		du consentement certifiée configurée par l’éditeur. Les données ne sont pas vendues par Dofight.
	</p>
	<h2>Durées de conservation</h2>
	<p>
		Les données du compte et les publications sont conservées jusqu’à leur suppression par l’utilisateur ou leur suppression pour modération. La suppression du compte efface le profil, les publications et les fichiers de captures de l’utilisateur. Les signalements qu’il a rédigés sont anonymisés (le lien avec le compte est supprimé) et conservés pour la modération ; ils sont supprimés avec le
		combat concerné ou par un administrateur. Les timecodes qu’il a proposés ou validés sur les combats d’autres auteurs sont aussi anonymisés. Les journaux d’administration sont conservés <strong>{LEGAL_LOG_RETENTION}</strong> et peuvent contenir, pour les actions de modération antérieures, des copies de données te concernant (par exemple l’identifiant du compte auteur d’un signalement) ; la suppression
		du compte n’y ajoute aucune entrée. Les entrées plus anciennes sont supprimées automatiquement chaque jour. Les copies de sauvegarde de la base et des fichiers de captures sont chiffrées et conservées dans un stockage indépendant à accès restreint : copies quotidiennes pendant 30 jours et copies hebdomadaires pendant trois mois (environ 14 copies). Une donnée supprimée du service peut donc subsister
		dans ces copies chiffrées jusqu’à l’expiration de la durée applicable ; elle n’est pas utilisée pour le service courant et n’est restaurée qu’en cas d’incident technique, après réapplication des suppressions intervenues depuis la copie.
	</p>
	<h2>Cookies</h2>
	<p>
		Dofight utilise des cookies techniques strictement nécessaires à la connexion (état OAuth/PKCE et session Supabase) et aucune mesure d’audience. Aucune publicité n’est chargée sur les autres pages du site. Sur la seule page <a class="muted-link" data-sveltekit-reload href="/soutenir"> /soutenir </a>, si tu cliques sur « Afficher les publicités », des contenus publicitaires tiers (iframe,
		bannière ou Google AdSense) peuvent être chargés et déposer leurs propres cookies ou traceurs (par exemple les cookies publicitaires Google) ; Dofight initialise Consent Mode sur refus. Afficher les publicités ne donne pas automatiquement ton accord pour la personnalisation ou la mesure d’audience. Ton choix d’affichage, sa version et sa date sont mémorisés pendant 180 jours dans le stockage
		local du navigateur et tu peux le retirer à tout moment avec « Masquer les publicités ». Aucune publicité n’est chargée avant ton accord.
	</p>
	<p>
		Masquer les annonces arrête leur affichage sur Dofight. Ce choix ne supprime pas les cookies déjà enregistrés par les partenaires publicitaires. Si le message de consentement Google est disponible, tu peux revoir tes choix avec « Gérer mes préférences Google » dans la <a class="muted-link" data-sveltekit-reload href="/soutenir#publicites">rubrique Publicités</a>. Tu peux également
		<a class="muted-link" href="https://policies.google.com/technologies/partner-sites?hl=fr">consulter les explications de Google sur son utilisation des données</a>.
	</p>
	<h2>Tes droits</h2>
	<p>
		Le navigateur conserve ton choix de thème. Le brouillon de publication est lié à ton compte et expire après sept jours sans modification. Il est effacé à la déconnexion, au changement de compte, après publication ou avec « Abandonner le brouillon ». Les fichiers ne sont pas inclus. L’export JSON indique les chemins des captures. Ouvre chaque image depuis ton combat pour l’enregistrer avant de
		supprimer ton compte. Dès confirmation, les combats sont retirés. Si le nettoyage échoue, confirme à nouveau la suppression pour la terminer.
	</p>
	<p>
		Tu peux modifier ton pseudo, ta bio et tes liens depuis « Mon compte », exporter toutes tes données au format JSON depuis « Mon compte » (lien « Exporter mes données (JSON) ») et supprimer définitivement ton compte Dofight depuis « Mon compte » (cette suppression ne supprime pas ton compte Discord). Pour les autres demandes (rectification, limitation, opposition, réclamation), écris à
		l’adresse de contact. Tu peux aussi saisir la CNIL en France (cnil.fr).
	</p>
	<h2>Sécurité</h2>
	<p>
		Les accès sont protégés par l’authentification Discord via Supabase Auth (OAuth 2.0 avec PKCE) ; aucun mot de passe Dofight n’est créé ni stocké. Les cookies de session sont HttpOnly et SameSite=Lax. Les règles de sécurité de la base limitent chaque utilisateur à ses propres données, et les actions d’administration sont journalisées. Aucun système n’étant infaillible, signale tout incident via
		l’adresse de contact.
	</p>
	<h2>Mineurs</h2>
	<p>Le site ne cible pas spécifiquement les mineurs. Les personnes mineures doivent utiliser le service avec l’accord de leur représentant légal.</p>
	<p>Dernière mise à jour : décembre 2026.</p>
</article>
