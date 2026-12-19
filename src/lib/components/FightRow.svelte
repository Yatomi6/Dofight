<script lang="ts">
	import questBook from '#lib/assets/quest-book.svg';
	import { hideOnError } from '#lib/actions.js';
	import { fightMarkImage, formatDuration, formatPublicationDate, type Fight } from '#lib/catalogue.js';
	let { fight }: { fight: Fight } = $props();
	let mark = $derived(fightMarkImage(fight));
	let classImages = $derived(Object.fromEntries(fight.participants.map((participant) => [participant.name, participant.image ?? null])) as Record<string, string | null>);
	let levels = $derived(fight.participants.map((participant) => participant.level));
	let minLevel = $derived(levels.length ? Math.min(...levels) : 0);
	let maxLevel = $derived(levels.length ? Math.max(...levels) : 0);
</script>
<a href={'/combats/' + fight.id} class="fight-row">
	<span class="fight-mark" aria-hidden="true">
		{#if mark}
			<img src={mark} alt="" width="34" height="34" loading="lazy" use:hideOnError />
		{:else}
			<img src={questBook} alt="" width="30" height="30" loading="lazy" />
		{/if}
	</span>
	<div class="fight-name">
		<strong>{fight.title}</strong>
		<span>Niveau {fight.level}{fight.is_demo ? ' · Démo' : ''}</span>
	</div>
	<div class="team">{#each fight.team as name}<span>{#if classImages[name]}<img src={classImages[name]} alt="" width="18" height="18" loading="lazy" use:hideOnError />{/if}{name}</span>{/each}</div>
	<span class="fight-meta"><span>{fight.turns} tours</span><span>{formatDuration(fight.duration_seconds)}</span>{#if levels.length}<span>{fight.participants.length} perso{fight.participants.length === 1 ? '' : 's'} · Niv. {minLevel === maxLevel ? minLevel : `${minLevel}–${maxLevel}`}</span>{/if}<span>Publié le {formatPublicationDate(fight.created_at)}</span></span>
	<span class="arrow">→</span>
</a>
