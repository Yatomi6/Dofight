<script lang="ts">
	import statsIcon from '#lib/assets/stats-icon.svg';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	let fights = $derived(data.fights);
	let classes = $derived([...new Set(fights.flatMap((fight) => fight.team))].sort());
</script>
<svelte:head><title>Statistiques — Dofight</title></svelte:head>
<section class="panel"><h2 class="panel-title"><img src={statsIcon} alt="" width="26" height="26" />Classes représentées</h2>{#each classes as name}<div class="bar-row"><span class="bar-label">{#if data.classImages[name]}<img class="class-icon" src={data.classImages[name]} alt="" width="22" height="22" loading="lazy" />{/if}{name}</span><div class="bar-track"><div style:width={fights.filter(f => f.team.includes(name)).length / Math.max(1, fights.length) * 100 + '%'}></div></div><b>{fights.filter(f => f.team.includes(name)).length}</b></div>{/each}</section>
