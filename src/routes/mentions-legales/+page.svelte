<script lang="ts">
	import GameIcon from '#lib/components/GameIcon.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { LEGAL_CONTACT, LEGAL_EDITOR, LEGAL_REGION } from '#lib/legal.js';
</script>

<Seo title="Mentions légales — Dofight" description="Mentions légales du site Dofight, éditeur, hébergeur et signalement de contenu." />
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
	<p>La création de compte et la connexion passent uniquement par Discord ou Google OAuth, avec Supabase Auth comme intermédiaire technique. Discord Inc. et Google LLC appliquent leurs propres conditions d’utilisation et politique de confidentialité.</p>
	<h2>Propriété intellectuelle</h2>
	<p>Dofight est un projet indépendant, non affilié, non sponsorisé et non approuvé par Ankama. DOFUS et les éléments de son univers (noms, images de monstres, classes, succès, donjons) appartiennent à Ankama. Les données factuelles du catalogue proviennent de l’API publique Dofindex.</p>
	<p>Les textes, compositions de pages et éléments graphiques propres à Dofight restent la propriété de leur auteur. Les contenus publiés par un joueur restent sous sa responsabilité et sont diffusés selon la licence décrite dans les <a class="muted-link" href="/cgu">conditions générales d’utilisation</a>.</p>
	<h2>Signalement de contenu et droits</h2>
	<p>
		Chaque fiche de combat permet de signaler le combat, un record contesté, une capture ou un timecode ; les pages de guides et les profils permettent aussi de signaler une contribution ou un profil. Les signalements sont traités par l’équipe de modération (administrateurs et modérateurs désignés). Pour un contenu qui te concerne ou une atteinte à tes droits, tu peux utiliser la page <a
			class="muted-link"
			href="/retrait-contenu"
		>
			Retrait de contenu
		</a> sans créer de compte, ou écrire à l’adresse de contact ci-dessus.
	</p>
	<h2>Records et performances</h2>
	<p>Les badges de donjon sont calculés automatiquement à partir des combats publiés selon les <a class="muted-link" href="/regles-records">règles des records</a>. Les performances sont déclarées par les auteurs et ne constituent pas des records officiels vérifiés par l’éditeur.</p>
	<h2>Liens externes et services tiers</h2>
	<p>
		Les vidéos sont fournies par des services tiers (YouTube, Dailymotion, ou fichiers directs) et leurs propres conditions s’appliquent. Le lecteur vidéo n’est chargé qu’après le choix du visiteur. La page <a class="muted-link" data-sveltekit-reload href="/soutenir">Soutenir</a> peut afficher des liens vers un service de cagnotte tiers (Ko-fi) et, après accord du visiteur, des publicités de
		partenaires (par exemple Google AdSense le cas échéant). Dofight n’est pas responsable du contenu, des conditions ni des pratiques de ces services tiers. Le détail figure dans la <a class="muted-link" href="/confidentialite">politique de confidentialité</a>.
	</p>
</article>
