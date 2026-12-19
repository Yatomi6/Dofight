<script lang="ts">
	import questBook from '#lib/assets/quest-book.svg';
	import { fightMarkImage, formatDuration } from '#lib/catalogue.js';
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
		{#each data.fights as fight}
			{@const mark = fightMarkImage(fight)}
			<a href={'/combats/' + fight.id} class="fight-row">
				<span class="fight-mark" aria-hidden="true">
					{#if mark}
						<img src={mark} alt="" width="34" height="34" loading="lazy" />
					{:else}
						<img src={questBook} alt="" width="30" height="30" loading="lazy" />
					{/if}
				</span>
				<div class="fight-name">
					<strong>{fight.title}</strong>
					<span>Niveau {fight.level}{fight.is_demo ? ' · Démo' : ''}</span>
				</div>
				<div class="team">{#each fight.team as name}<span>{#if data.classImages[name]}<img src={data.classImages[name]} alt="" width="18" height="18" loading="lazy" />{/if}{name}</span>{/each}</div>
				<span class="fight-meta"><span>{fight.turns} tours</span><span>{formatDuration(fight.duration_seconds)}</span></span>
				<span class="arrow">→</span>
			</a>
		{/each}
	</div>
{:else}
	<div class="empty">Aucune publication pour cet auteur.</div>
{/if}
