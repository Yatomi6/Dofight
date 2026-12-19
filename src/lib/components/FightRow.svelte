<script lang="ts">
	import questBook from '#lib/assets/quest-book.svg';
	import { fightMarkImage, formatDuration, formatPublicationDate, type Fight } from '#lib/catalogue.js';
	let { fight, classImages }: { fight: Fight; classImages: Record<string, string> } = $props();
	let mark = $derived(fightMarkImage(fight));
</script>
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
	<div class="team">{#each fight.team as name}<span>{#if classImages[name]}<img src={classImages[name]} alt="" width="18" height="18" loading="lazy" />{/if}{name}</span>{/each}</div>
	<span class="fight-meta"><span>{fight.turns} tours</span><span>{formatDuration(fight.duration_seconds)}</span><span>Publié le {formatPublicationDate(fight.created_at)}</span></span>
	<span class="arrow">→</span>
</a>
