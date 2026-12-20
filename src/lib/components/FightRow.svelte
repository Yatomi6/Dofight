<script lang="ts">
	import GameIcon from '#lib/components/GameIcon.svelte';
	import FightBadges from '#lib/components/FightBadges.svelte';
	import FightVersion from '#lib/components/FightVersion.svelte';

	import { hideOnError } from '#lib/actions.js';
	import { fightGroupStats, fightMarkImage, formatDuration, formatPublicationDate, type Fight } from '#lib/catalogue.js';
	let { fight }: { fight: Fight } = $props();
	let mark = $derived(fightMarkImage(fight));
	let classImages = $derived(Object.fromEntries(fight.participants.map((participant) => [participant.name, participant.image ?? null])) as Record<string, string | null>);
	let groupStats = $derived(fightGroupStats(fight));
</script>

<a href={'/combats/' + fight.id} class="fight-row">
	<span class="fight-mark" aria-hidden="true">
		{#if mark}
			<img src={mark} alt="" width="34" height="34" loading="lazy" use:hideOnError />
		{:else}
			<GameIcon name="book" size={30} />
		{/if}
	</span>
	<div class="fight-name">
		<strong>{fight.title}</strong>
		<span>Niveau {fight.level}</span>
	</div>
	<div class="team">
		{#each fight.team as name, index (name + '-' + index)}<span>
				{#if classImages[name]}<img src={classImages[name]} alt="" width="18" height="18" loading="lazy" use:hideOnError />{/if}{name}
			</span>{/each}
	</div>
	<span class="fight-meta">
		<span>{fight.turns} tours</span><span>{formatDuration(fight.duration_seconds)}</span>{#if groupStats.size > 0}<span>
				{groupStats.size} perso{groupStats.size === 1 ? '' : 's'} · Niv. {groupStats.min === groupStats.max ? groupStats.min : `${groupStats.min}–${groupStats.max}`}
			</span>{/if}<FightVersion version={fight.game_version} /><span>{formatPublicationDate(fight.created_at)}</span>
	</span>
	<span class="arrow"><GameIcon name="sword" size={24} /></span>
	<FightBadges badges={fight.badges} />
</a>
