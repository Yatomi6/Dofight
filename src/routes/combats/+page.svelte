<script lang="ts">
	import { filterFights, type Filters } from '#lib/catalogue.js';
	import { page } from '$app/state';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	let fights = $derived(data.fights);
	let classes = $derived([...new Set(fights.flatMap((fight) => fight.team))].sort());
	let editedQuery = $state<string | undefined>(undefined);
	let query = $derived(editedQuery ?? page.url.searchParams.get('q') ?? '');
	let kind = $state<Filters['kind']>('');
	let member = $state('');
	let results = $derived(filterFights(fights, { q: query.trim(), kind, member }));
</script>
<svelte:head><title>Combats — Dofight</title></svelte:head>
<div class="page-heading"><a class="muted-link" href="/">← Accueil</a><h1>Bibliothèque de combats</h1><p>Explore les compositions et filtre les combats.</p></div>
<div class="filter-panel"><label>Recherche<input type="search" value={query} oninput={(event) => { editedQuery = event.currentTarget.value; }} placeholder="Combat ou classe" /></label><label>Type<select bind:value={kind}><option value="">Tous les types</option><option>Donjon</option><option>Quête</option><option>Défi</option></select></label><label>Classe<select bind:value={member}><option value="">Toutes les classes</option>{#each classes as name}<option>{name}</option>{/each}</select></label><button class="secondary" onclick={() => { editedQuery = ''; kind = ''; member = ''; }}>Réinitialiser</button></div>
<p class="result-count" aria-live="polite">{results.length} combat{results.length === 1 ? '' : 's'}</p>
<div class="fight-list">
	{#each results as fight}
		<a href={'/combats/' + fight.id} class="fight-row"><span class="fight-mark">⚔</span><div class="fight-name"><strong>{fight.title}</strong><span>{fight.kind} · Niveau {fight.level}{fight.is_demo ? ' · Démo' : ''}</span></div><div class="team">{#each fight.team as name}<span>{name}</span>{/each}</div><span class="turns">{fight.turns} tours</span><span class="arrow">→</span></a>
	{:else}<div class="empty">Aucun combat trouvé. Essaie une autre recherche ou réinitialise les filtres.</div>{/each}
</div>
