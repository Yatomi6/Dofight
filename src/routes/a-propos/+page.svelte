<script lang="ts">
	import GameIcon from '#lib/components/GameIcon.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import ProjectHeading from '#lib/components/ProjectHeading.svelte';
	import { LEGAL_EDITOR } from '#lib/legal.js';
</script>

<Seo title="À propos de Dofight — Combats et guides DOFUS" description="Découvre comment Dofight rassemble les combats de donjon de DOFUS, compare les stratégies et partage les conseils des joueurs." />
<article class="project-page">
	<ProjectHeading scene="team" title="À propos de Dofight" intro="Dofight est une bibliothèque gratuite de combats de donjon sur DOFUS. Les joueurs y partagent leurs vidéos et expliquent comment ils ont réussi un combat." />
	<div class="project-columns">
		<div class="project-copy">
			<section>
				<h2><GameIcon name="sword" size={28} />Une stratégie adaptée à ton équipe</h2>
				<p>Tu joues en duo avec un Iop et un Crâ. Tu trouves une vidéo du bon donjon, mais le joueur part à huit et compte sur une classe que tu n’as pas. Comment savoir si son approche fonctionnera pour toi ?</p>
				<p>Dans la <a href="/combats?member=Cr%C3%A2&member=Iop&composition=exacte">bibliothèque filtrée sur ce duo</a>, la composition exacte limite la recherche à ces deux personnages. Si tu veux aussi voir les groupes qui les accompagnent, passe à la composition partielle. Choisis ensuite le donjon et les succès que tu vises.</p>
			</section>
			<section>
				<h2><GameIcon name="scroll" size={28} />Ce qu’une fiche ajoute à la vidéo</h2>
				<p>Compare les niveaux, la durée, le nombre de tours et la version du jeu. Lorsque l’auteur a ajouté des captures, tu peux aussi examiner l’équipement ou le placement de départ. Les repères vidéo permettent de revenir directement au tour décisif.</p>
				<p>Les badges distinguent les performances parmi les combats publiés sur Dofight. Un record de vitesse et un record de niveau répondent à deux questions différentes. Pour préparer une première victoire, commence par une équipe proche de la tienne.</p>
				<a href="/guides/analyser-un-combat">Lire le guide pour analyser un combat</a>
			</section>
			<section>
				<h2><GameIcon name="royalTofu" size={28} />Qui fait vivre Dofight ?</h2>
				<p>{LEGAL_EDITOR} édite ce projet communautaire indépendant. Les joueurs choisissent les vidéos qu’ils publient et rédigent les conseils. Les auteurs valident les repères proposés sur leurs combats. Si une publication pose problème, utilise « Signaler » sur sa fiche pour prévenir la modération.</p>
				<p>Les données du catalogue proviennent de Dofindex. DOFUS et son univers appartiennent à Ankama. Dofight n’est ni affilié à Ankama ni sponsorisé par l’éditeur du jeu.</p>
			</section>
		</div>
		<aside class="project-aside">
			<h2><GameIcon name="feather" size={28} />Participer au projet</h2>
			<p>La consultation est libre. Avec ton compte Discord ou Google, tu peux publier une victoire, enregistrer tes recherches et compléter les guides.</p>
			<a class="button" href="/publier">Publier un combat</a>
			<a href="/guides">Parcourir les guides</a>
			<a data-sveltekit-reload href="/soutenir">Comment soutenir Dofight ?</a>
			<a href="/mentions-legales">Mentions légales et contact</a>
		</aside>
	</div>
</article>
