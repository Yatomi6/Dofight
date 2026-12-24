<script lang="ts">
	import GameIcon from '#lib/components/GameIcon.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { LEGAL_CONTACT, TERMS_UPDATED_LABEL, TERMS_VERSION } from '#lib/legal.js';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
</script>

<Seo title="Conditions générales d’utilisation — Dofight" description="Conditions générales d’utilisation de Dofight : contenus, licence de diffusion, modération, sanctions et recours." />
<article class="panel legal-panel">
	<h1><GameIcon name="scroll" size={38} />Conditions générales d’utilisation</h1>
	<p>
		En créant un compte ou en publiant sur Dofight, tu acceptes les présentes conditions générales d’utilisation dans leur version du <strong>{TERMS_UPDATED_LABEL}</strong> (identifiant {TERMS_VERSION}). Dofight est un site communautaire indépendant, gratuit et non affilié à Ankama. Si tu refuses ces conditions, ne publie aucun contenu et tu peux supprimer ton compte.
	</p>
	{#if form?.message}<p class="notice" role="status">{form.message}</p>{/if}
	<section class="panel legal-acceptance" aria-labelledby="terms-acceptance-title">
		<h2 id="terms-acceptance-title">Acceptation de la version en vigueur</h2>
		{#if data.loggedIn}
			{#if data.accepted}
				<p role="status">Tu as accepté la version du {data.termsUpdatedLabel} des conditions générales.</p>
			{:else}
				<p>Les conditions ont évolué depuis ta dernière acceptation{data.acceptedVersion ? ` (version précédemment acceptée : ${data.acceptedVersion})` : ''}. Tu peux confirmer ta lecture et ton accord ci-dessous.</p>
				<form method="POST" action="?/acceptTerms">
					<input type="hidden" name="version" value={data.termsVersion} />
					<label class="checkbox-row">
						<input type="checkbox" required /><span>J’ai lu et j’accepte les conditions générales du {data.termsUpdatedLabel} ainsi que la <a class="muted-link" href="/confidentialite">politique de confidentialité</a>.</span>
					</label>
					<button class="button" type="submit">Accepter ces conditions</button>
				</form>
			{/if}
		{:else}
			<p><a class="muted-link" href="/connexion?next=%2Fcgu">Connecte-toi avec Discord ou Google</a> pour enregistrer ton acceptation de cette version.</p>
		{/if}
	</section>
	<h2>Compte et âge</h2>
	<ul>
		<li>La création de compte et la connexion se font uniquement avec Discord ou Google (OAuth via Supabase Auth). Aucun mot de passe Dofight n’est créé ni stocké.</li>
		<li>Tu dois choisir un pseudo unique et respecter les droits des autres personnes. Tu es responsable de l’activité de ton compte et de la sécurité de ton compte Discord ou Google.</li>
		<li>Le site ne cible pas spécifiquement les mineurs. Les personnes mineures doivent utiliser Dofight avec l’accord de leur représentant légal et ne peuvent pas publier de données personnelles sur elles-mêmes ou sur autrui.</li>
		<li>Un compte peut faire l’objet d’un avertissement, d’une suspension temporaire ou d’un bannissement définitif selon la gravité et la répétition des manquements.</li>
		<li>La suppression de ton compte Dofight depuis « Mon compte » ne supprime ni ton compte Discord ni ton compte Google.</li>
	</ul>
	<h2>Contenus publiés</h2>
	<p>
		Tu ne peux publier que des combats liés aux donjons du catalogue et respecter les limites en vigueur (notamment 5 publications par 24 heures et une minute entre deux publications). Tu t’engages à renseigner des informations exactes et à ne pas présenter une performance non vérifiable comme un record officiel : les données sont déclarées par leur auteur et ne sont pas contrôlées par Dofight.
	</p>
	<p>Il est interdit de publier, d’héberger ou de lier :</p>
	<ul>
		<li>des contenus injurieux, haineux, harcelants, menaçants, diffamatoires ou à caractère sexuel ;</li>
		<li>du spam, de la publicité non sollicitée ou des liens malveillants, trompeurs ou masqués par un raccourcisseur ;</li>
		<li>des contenus illégaux, trompeurs, usurpant l’identité d’une personne ou portant atteinte à la vie privée ou aux droits d’autrui ;</li>
		<li>des vidéos ou descriptions sans rapport avec le combat présenté, ou des vidéos supprimées ou privées présentées comme disponibles ;</li>
		<li>des données personnelles d’autrui (adresse, téléphone, adresse e-mail, identifiant Discord ou Google privé, etc.).</li>
	</ul>
	<p>
		Les vidéos sont fournies par des services tiers (YouTube, Dailymotion ou fichiers directs) et restent soumises à leurs propres conditions. Sur les fiches de combat, le lecteur n’est chargé qu’après ton clic. Les captures et textes que tu publies doivent respecter les <a class="muted-link" href="/regles-records">règles des records et des performances</a>.
	</p>
	<h2>Licence de diffusion et propriété de tes contenus</h2>
	<p>
		Tu conserves la propriété de ton contenu. En publiant un combat, une capture, un conseil, une ressource, un timecode ou un élément de profil, tu autorises Dofight à <strong>reproduire, afficher, diffuser et adapter techniquement</strong> ce contenu dans le cadre du service (par exemple : redimensionner ou compresser une capture, créer une miniature, l’afficher sur les pages publiques, les listes,
		le palmarès, le plan du site ou les aperçus de partage), dans le monde entier, gratuitement et pour toute la durée pendant laquelle le contenu reste publié. Cette autorisation prend fin lorsque tu retires le contenu ou ton compte, sans préjudice des copies techniques de sauvegarde conservées selon la politique de confidentialité.
	</p>
	<p>Ton pseudo, ton avatar Discord ou Google, ta date d’inscription, ta bio et tes liens facultatifs sont publics lorsque tu as au moins un combat publié. Tu peux modifier ou supprimer ces informations depuis « Mon compte ». Ne publie pas de contenu que tu n’as pas le droit de partager (images, vidéos, textes ou données appartenant à un tiers).</p>
	<h2>Modération, signalements et sanctions</h2>
	<p>
		Les visiteurs et les comptes connectés peuvent signaler un combat, un record contesté, une capture, un timecode, un profil ou une contribution de guide depuis les pages concernées. Les signalements sont traités par l’équipe de modération, composée d’administrateurs et de modérateurs désignés, dont l’accès est limité aux fonctions nécessaires. Chaque action de modération est inscrite dans un
		journal interne.
	</p>
	<ul>
		<li><strong>Avertissement</strong> : rappel à l’ordre conservé dans ton historique.</li>
		<li><strong>Suspension temporaire</strong> : blocage des publications, contributions, signalements et modifications publiques pendant une durée de 1 à 365 jours. Tu peux toujours te connecter, consulter, retirer tes contenus, exporter tes données ou supprimer ton compte.</li>
		<li><strong>Bannissement définitif</strong> : décidé par un administrateur en cas de manquement grave ou répété. Les mêmes droits de consultation, retrait et suppression restent disponibles.</li>
	</ul>
	<p>
		Tu peux consulter l’historique de tes avertissements et suspensions dans « Mon compte ». Pour contester une sanction ou demander une réexamen, écris à <a class="muted-link" href={`mailto:${LEGAL_CONTACT}`}>{LEGAL_CONTACT}</a> en précisant ton pseudo et l’action concernée. Une personne qui n’a pas de compte peut demander le retrait d’un contenu ou signaler une atteinte à ses droits via la page
		<a class="muted-link" href="/retrait-contenu">Retrait de contenu</a>.
	</p>
	<h2>Données personnelles</h2>
	<p>
		Les données collectées, les services tiers, les durées de conservation et tes droits sont décrits dans la <a class="muted-link" href="/confidentialite">politique de confidentialité</a>. Tu peux exercer ton droit d’accès, de rectification, d’effacement ou d’opposition en écrivant à l’éditeur ou depuis « Mon compte » (export JSON et suppression).
	</p>
	<h2>Propriété intellectuelle</h2>
	<p>DOFUS et ses éléments appartiennent à Ankama. Dofight utilise des données factuelles et des images fournies par Dofindex. Les vidéos intégrées proviennent de services tiers et restent soumises à leurs conditions. Dofight est un projet indépendant, non sponsorisé et non approuvé par Ankama.</p>
	<h2>Responsabilité, disponibilité et liens externes</h2>
	<p>
		Dofight fournit la bibliothèque « en l’état », sans garantie d’exhaustivité ou d’absence d’erreur. Les stratégies publiées par les joueurs ne sont pas des conseils officiels. L’éditeur ne peut être tenu responsable des contenus publiés par les utilisateurs, des services tiers liés ni des indisponibilités techniques. Le site peut être interrompu temporairement pour maintenance ou sécurité ; un
		message d’information est affiché lorsque possible.
	</p>
	<h2>Fermeture du compte et suppression</h2>
	<p>Tu peux supprimer ton compte à tout moment depuis « Mon compte ». L’éditeur peut restreindre ou fermer un compte en cas de manquement aux présentes conditions, après notification lorsque les circonstances le permettent. Les contenus retirés pour modération peuvent être conservés dans les sauvegardes chiffrées et les journaux selon les durées indiquées dans la politique de confidentialité.</p>
	<h2>Modification des conditions</h2>
	<p>
		Ces conditions sont versionnées. En cas de changement important, la nouvelle version est datée et les utilisateurs connectés voient un bandeau les invitant à la lire et à l’accepter. Si tu refuses une nouvelle version, tu peux cesser d’utiliser le service et supprimer ton compte. L’acceptation de chaque version est enregistrée avec sa date. Le droit applicable est le droit français, sans
		priver un consommateur des protections impératives de son lieu de résidence.
	</p>
	<p>Dernière mise à jour : {TERMS_UPDATED_LABEL} (version {TERMS_VERSION}).</p>
</article>
