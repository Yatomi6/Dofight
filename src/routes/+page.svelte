<script lang="ts">
	import { fights, classes } from '#lib/fights.js';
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
			<input id="hero-search" name="q" bind:value={query} placeholder="Rechercher un combat, une classe..." />
			<button class="button" type="submit">Rechercher</button>
		</form>
		<div class="hero-links"><a href="/combats">Tous les combats <span>↗</span></a><a href="/publier">Partager mon expérience <span>↗</span></a></div>
	</div>
	<div class="hero-data">
		<div class="data-heading"><span>Bibliothèque</span><span class="sample">Démo</span></div>
		<div class="metric-row"><div><strong>{fights.length}</strong><span>Combats exemples</span></div><div><strong>{classes.length}</strong><span>Classes représentées</span></div></div>
		<div class="data-heading">Répartition par type</div>
		{#each ['Donjon', 'Quête', 'Défi'] as kind}
			<div class="bar-row"><span>{kind}</span><div class="bar-track"><div style:width={fights.filter(f => f.kind === kind).length / fights.length * 100 + '%'}></div></div><b>{fights.filter(f => f.kind === kind).length}</b></div>
		{/each}
		<a class="muted-link" href="/statistiques">Voir les statistiques ↗</a>
	</div>
</section>
<section class="section">
	<div class="section-heading"><div><h2>Explore Dofight</h2><p>Retrouve les informations dont tu as besoin pour préparer tes combats.</p></div></div>
	<div class="features">
		<a class="feature" href="/combats"><span class="feature-icon">▤</span><div><h3>Bibliothèque de combats</h3><p>Recherche, filtre et consulte les compositions.</p></div><span class="arrow">→</span></a>
		<a class="feature" href="/publier"><span class="feature-icon amber">+</span><div><h3>Partager un combat</h3><p>Prépare une publication et décris ta stratégie.</p></div><span class="arrow">→</span></a>
		<a class="feature" href="/statistiques"><span class="feature-icon blue">▥</span><div><h3>Statistiques</h3><p>Observe les classes et les types de combats.</p></div><span class="arrow">→</span></a>
	</div>
</section>
<section class="section">
	<div class="section-heading"><div><h2>Combats à découvrir</h2><p>Exemples pour parcourir la bibliothèque.</p></div><a class="muted-link" href="/combats">Tout voir →</a></div>
	<div class="fight-list">
		{#each fights.slice(0, 3) as fight}
			<a href={'/combats/' + fight.id} class="fight-row"><span class="fight-mark" aria-hidden="true">{fight.kind === 'Donjon' ? '⚔' : '◇'}</span><div class="fight-name"><strong>{fight.title}</strong><span>{fight.kind} · Niveau {fight.level}</span></div><div class="team">{#each fight.team as member}<span>{member}</span>{/each}</div><span class="turns">{fight.turns} tours</span><span class="arrow">→</span></a>
		{/each}
	</div>
</section>
