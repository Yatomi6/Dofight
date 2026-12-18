<script lang="ts">
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	let fights = $derived(data.fights);
	let classes = $derived([...new Set(fights.flatMap((fight) => fight.team))].sort());
</script>
<svelte:head><title>Statistiques — Dofight</title></svelte:head>
<div class="page-heading"><a class="muted-link" href="/">← Accueil</a><h1>Statistiques</h1><p>Indicateurs calculés à partir des {fights.length} combats du catalogue.{#if fights.some(f => f.is_demo)} Inclut des combats de démonstration.{/if}</p></div>
<div class="detail-grid"><section class="panel"><h2>Classes représentées</h2>{#each classes as name}<div class="bar-row"><span>{name}</span><div class="bar-track"><div style:width={fights.filter(f => f.team.includes(name)).length / Math.max(1, fights.length) * 100 + '%'}></div></div><b>{fights.filter(f => f.team.includes(name)).length}</b></div>{/each}</section><section class="panel"><h2>Types de combats</h2>{#each ['Donjon', 'Quête', 'Défi'] as kind}<div class="bar-row"><span>{kind}</span><div class="bar-track"><div style:width={fights.filter(f => f.kind === kind).length / Math.max(1, fights.length) * 100 + '%'}></div></div><b>{fights.filter(f => f.kind === kind).length}</b></div>{/each}</section></div>
