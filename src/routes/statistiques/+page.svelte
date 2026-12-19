<script lang="ts">
	import statsIcon from '#lib/assets/stats-icon.svg';
	import { hideOnError } from '#lib/actions.js';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	let maxCount = $derived(Math.max(1, ...data.stats.classes.map((entry) => entry.count)));
</script>
<svelte:head><title>Statistiques — Dofight</title></svelte:head>
<section class="panel">
	<h2 class="panel-title"><img src={statsIcon} alt="" width="26" height="26" />Classes représentées</h2>
	<p>{data.stats.real_fights} combat{data.stats.real_fights === 1 ? '' : 's'} publié{data.stats.real_fights === 1 ? '' : 's'} par la communauté{#if data.stats.demo_fights > 0} · {data.stats.demo_fights} démo{data.stats.demo_fights === 1 ? '' : 's'} exclu{data.stats.demo_fights === 1 ? '' : 's'} des statistiques de classes{/if}.</p>
	{#each data.stats.classes as entry}
		<div class="bar-row">
			<span class="bar-label">{#if data.classImages[entry.name]}<img class="class-icon" src={data.classImages[entry.name]} alt="" width="22" height="22" loading="lazy" use:hideOnError />{/if}{entry.name}</span>
			<div class="bar-track"><div style:width={entry.count / maxCount * 100 + '%'}></div></div>
			<b>{entry.count}</b>
		</div>
	{:else}
		<div class="empty">Aucun combat communautaire publié pour le moment.</div>
	{/each}
</section>
