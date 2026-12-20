<script lang="ts">
	import GameIcon from '#lib/components/GameIcon.svelte';
	import ProjectHeading from '#lib/components/ProjectHeading.svelte';
	import Seo from '#lib/components/Seo.svelte';
</script>

<Seo type="article" title="Comment analyser un combat de donjon — Dofight" description="Prépare ton prochain donjon DOFUS en comparant deux vidéos, en repérant le premier tour décisif et en testant une variante de placement." />
<article class="project-page">
	<a href="/guides" class="guide-return">Tous les guides</a>
	<ProjectHeading scene="guide" title="Comment analyser un combat de donjon" intro="Tu suis les mêmes tours que dans la vidéo, mais le boss finit une case trop loin. Pour trouver ce qui change, remonte au premier moment où les deux combats divergent." />
	<div class="project-columns">
		<div class="project-copy">
			<section>
				<h2><GameIcon name="book" size={28} />Choisir deux tentatives comparables</h2>
				<p>Dans la <a href="/combats">bibliothèque</a>, sélectionne ton donjon, puis les succès visés. Choisis les classes de ton équipe et active la composition exacte. Compare ensuite la version du jeu et les niveaux des personnages sur les fiches. Le filtre de niveau de la bibliothèque concerne le donjon.</p>
				<p>Si les résultats sont rares, garde le succès et retire d’abord la composition exacte. Cherche une équipe où un autre personnage remplit le rôle dont tu as besoin, par exemple repousser un monstre ou protéger un allié exposé.</p>
			</section>
			<section>
				<h2><GameIcon name="time" size={28} />Faire une pause avant la première action</h2>
				<p>Repère les cases de départ, les obstacles et l’ordre de jeu. Quelle cible peut atteindre ton équipe avant de subir des dégâts ? Quel personnage doit jouer juste avant le monstre pour l’éloigner ? Note aussi les points de mouvement nécessaires pour rejoindre la case choisie.</p>
				<p>Regarde le premier tour une seconde fois en suivant un seul adversaire. Note sa position avant et après chacun de ses déplacements. Une différence d’une case peut ouvrir une ligne de vue ou fermer un passage.</p>
			</section>
			<section>
				<h2><GameIcon name="compass" size={28} />Retrouver la décision qui change le tour suivant</h2>
				<p>Imagine que ton Iop doive atteindre le boss au deuxième tour. Dans la vidéo, le Crâ repousse un monstre qui bloque le passage. Dans ta tentative, il attaque le boss et le passage reste occupé. Compare les positions au début du deuxième tour, puis essaie le dégagement au premier tour en gardant les mêmes cases de départ.</p>
				<p>Si le passage est libre mais que la cible reste hors de portée, vérifie les déplacements et les effets encore actifs. Modifie un seul élément par essai pour savoir ce qui a réellement aidé.</p>
			</section>
			<section>
				<h2><GameIcon name="feather" size={28} />Partager ce que tu as appris</h2>
				<p>Sur la fiche, propose un repère au début de la séquence utile. « Tour 1 — libérer le passage du Iop » donne une raison précise de revoir la scène. L’auteur peut valider ta proposition. Si la solution fonctionne avec plusieurs équipes, ajoute un conseil sur la <a href="/donjons">page du donjon</a> en indiquant ses conditions et ses limites.</p>
			</section>
		</div>
		<aside class="project-aside">
			<h2><GameIcon name="scroll" size={28} />À noter pendant la vidéo</h2>
			<ul>
				<li>Version, succès et composition</li>
				<li>Cases de départ et initiative</li>
				<li>Premier déplacement différent</li>
				<li>Action à tester au prochain essai</li>
			</ul>
			<a class="button" href="/combats">Chercher un combat</a>
		</aside>
	</div>
</article>
