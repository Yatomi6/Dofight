<script lang="ts">
	import FightRow from '#lib/components/FightRow.svelte';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
</script>
<svelte:head><title>{data.author.name} — Dofight</title></svelte:head>
<p class="detail-back"><a class="muted-link" href="/combats">← Tous les combats</a></p>
<div class="author-heading">
	<h1>{data.author.name}</h1>
	<span>{data.fights.length} publication{data.fights.length === 1 ? '' : 's'}</span>
</div>
{#if data.fights.length}
	<div class="fight-list">
		{#each data.fights as fight (fight.id)}
			<FightRow {fight} classImages={data.classImages} />
		{/each}
	</div>
{:else}
	<div class="empty">Aucune publication pour cet auteur.</div>
{/if}
