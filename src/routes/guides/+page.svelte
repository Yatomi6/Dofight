<script lang="ts">
	import Seo from '#lib/components/Seo.svelte';
</script>

<Seo title="Guides — Dofight" description="Pages dédiées par donjon, classe et succès : meilleurs combats, conseils des joueurs et ressources externes." />
<h1 class="sr-only">Guides</h1>
<div class="guide-card-grid guide-hub-grid">
	<a class="guide-card guide-hub-card" href="/donjons">
		<span class="guide-card-icon" aria-hidden="true">◈</span>
		<span class="guide-card-copy">
			<strong>Donjons</strong><small> Badges, records, meilleurs combats, conseils et ressources pour chaque donjon. </small>
		</span>
	</a>
	<a class="guide-card guide-hub-card" href="/classes">
		<span class="guide-card-icon" aria-hidden="true">⚔</span>
		<span class="guide-card-copy">
			<strong>Classes</strong><small>Meilleurs combats avec chaque classe, astuces et guides.</small>
		</span>
	</a>
	<a class="guide-card guide-hub-card" href="/succes">
		<span class="guide-card-icon" aria-hidden="true">★</span>
		<span class="guide-card-copy">
			<strong>Succès</strong><small>Meilleurs combats réussis avec chaque succès et conseils.</small>
		</span>
	</a>
	<a class="guide-card guide-hub-card" href="/palmares">
		<span class="guide-card-icon" aria-hidden="true">◆</span>
		<span class="guide-card-copy">
			<strong>Palmarès</strong><small>Classement des contributeurs par période et combats publiés.</small>
		</span>
	</a>
</div>
