<script lang="ts">
	import FightRow from '#lib/components/FightRow.svelte';
	import statsIcon from '#lib/assets/stats-icon.svg';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	let fights = $derived(data.fights);
	let classes = $derived([...new Set(fights.flatMap((fight) => fight.team))].sort());
	let query = $state('');
</script>

<svelte:head><title>Dofight — Bibliothèque de combats</title><meta name="description" content="Explore les combats et découvre des compositions adaptées à tes personnages." /></svelte:head>

<section class="hero">
	<div class="hero-copy">
		<div class="eyebrow"><span class="dot"></span> Bibliothèque communautaire</div>
		<h1>Le prochain combat<br /> commence ici.</h1>
		<p>Explore les stratégies, compare les compositions et trouve une approche adaptée à tes personnages.</p>
		<form class="search-hero" action="/combats" method="GET">
			<label class="sr-only" for="hero-search">Rechercher un combat</label>
			<span class="search-icon" aria-hidden="true">⌕</span>
			<input id="hero-search" name="q" bind:value={query} placeholder="Rechercher un donjon ou un boss..." />
			<button class="button" type="submit">Rechercher</button>
		</form>
		<div class="hero-links"><a href="/combats">Tous les combats <span>↗</span></a><a href="/publier">Partager mon expérience <span>↗</span></a></div>
	</div>
	<div class="hero-data">
		<div class="data-heading"><span>Bibliothèque</span>{#if fights.some(f => f.is_demo)}<span class="sample">Démo</span>{/if}</div>
		<div class="metric-row"><div><strong>{fights.length}</strong><span>Combats au catalogue</span></div><div><strong>{classes.length}</strong><span>Classes représentées</span></div></div>
		<a class="muted-link" href="/statistiques">Voir les statistiques ↗</a>
	</div>
</section>
<section class="section">
	<div class="section-heading"><div><h2>Explore Dofight</h2><p>Retrouve les informations dont tu as besoin pour préparer tes combats.</p></div></div>
	<div class="features">
		<a class="feature" href="/combats"><span class="feature-icon">▤</span><div><h3>Bibliothèque de combats</h3><p>Recherche, filtre et consulte les compositions.</p></div><span class="arrow">→</span></a>
		<a class="feature" href="/publier"><span class="feature-icon amber">+</span><div><h3>Partager un combat</h3><p>Prépare une publication et décris ta stratégie.</p></div><span class="arrow">→</span></a>
		<a class="feature" href="/statistiques"><span class="feature-icon blue"><img src={statsIcon} alt="" width="27" height="27" /></span><div><h3>Statistiques</h3><p>Observe les classes représentées dans les combats.</p></div><span class="arrow">→</span></a>
	</div>
</section>
<section class="section">
	<div class="section-heading"><div><h2>Combats à découvrir</h2><p>Parcours les compositions et stratégies disponibles.</p></div><a class="muted-link" href="/combats">Tout voir →</a></div>
	<div class="fight-list">
		{#each fights.slice(0, 3) as fight (fight.id)}
			<FightRow {fight} classImages={data.classImages} />
		{/each}
	</div>
</section>
