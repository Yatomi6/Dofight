<script lang="ts">
	import GameIcon, { badgeIcon } from '#lib/components/GameIcon.svelte';
	import { badgeDescription, badgeKind, badgeLabel, sortBadgesGeneralFirst, type FightBadge } from '#lib/badges.js';

	let { badges }: { badges: FightBadge[] } = $props();
	let orderedBadges = $derived(sortBadgesGeneralFirst(badges));
</script>

{#if orderedBadges.length}
	<span class="fight-badges" role="list" aria-label="Badges de donjon de ce combat">
		{#each orderedBadges as badge, index (badge.badge_type + '-' + (badge.class_name ?? '') + '-' + index)}
			<span class="fight-badge" role="listitem" data-badge-type={badge.badge_type} data-badge-kind={badgeKind(badge.badge_type)} title={badgeDescription(badge)}>
				<GameIcon name={badgeIcon(badge.badge_type)} size={18} />{badgeLabel(badge)}
			</span>
		{/each}
	</span>
{/if}
