<script lang="ts">
	import GameIcon from '#lib/components/GameIcon.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { LEGAL_CONTACT, LEGAL_EDITOR, LEGAL_REGION } from '#lib/legal.js';
</script>

<Seo title="Mentions légales — Dofight" description="Mentions légales du site Dofight." />
<article class="panel legal-panel">
	<h1><GameIcon name="book" size={38} />Mentions légales</h1>
	<h2>Éditeur du site</h2>
	<p>
		Dofight est un projet communautaire indépendant à but non lucratif, édité à titre personnel par <strong>
			{LEGAL_EDITOR}
		</strong>.
	</p>
	<p>Tu peux écrire à <a class="muted-link" href={`mailto:${LEGAL_CONTACT}`}>{LEGAL_CONTACT}</a>.</p>
	<h2>Hébergement</h2>
	<p>
		Le site est hébergé par Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis. La base de données est hébergée par Supabase Inc. dans la région <strong>{LEGAL_REGION}</strong>.
	</p>
	<p>La création de compte et la connexion passent uniquement par Discord OAuth, avec Supabase Auth comme intermédiaire technique. Discord Inc. applique ses propres conditions d’utilisation et politique de confidentialité.</p>
	<h2>Propriété intellectuelle</h2>
	<p>Dofight est un projet indépendant, non affilié, non sponsorisé et non approuvé par Ankama. DOFUS et les éléments de son univers (noms, images de monstres, classes, succès, donjons) appartiennent à Ankama. Les données factuelles du catalogue proviennent de l’API publique Dofindex.</p>
	<p>Les textes, compositions de pages et éléments graphiques propres à Dofight restent la propriété de leur auteur. Toute reproduction de contenu publié par un joueur reste sous sa responsabilité.</p>
	<h2>Signalement de contenu</h2>
	<p>Chaque fiche de combat permet de signaler un contenu aux administrateurs. Pour toute demande relative à un contenu, utilise aussi l’adresse de contact indiquée ci-dessus.</p>
	<h2>Liens externes</h2>
	<p>
		Les vidéos sont fournies par des services tiers (YouTube, Dailymotion, ou fichiers directs) et leurs propres conditions s’appliquent. La page <a class="muted-link" data-sveltekit-reload href="/soutenir">/soutenir</a> peut afficher des liens vers des services de cagnotte ou de soutien tiers et, après accord du visiteur, des publicités de partenaires (par exemple Google AdSense le cas échéant). Dofight
		n’est pas responsable du contenu, des conditions ni des pratiques de ces services tiers.
	</p>
</article>
