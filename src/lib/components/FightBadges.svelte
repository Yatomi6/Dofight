<script lang="ts">
	import { badgeDescription, badgeLabel, type FightBadge } from '#lib/badges.js';

	let { badges }: { badges: FightBadge[] } = $props();
</script>

{#if badges.length}
	<span class="fight-badges" role="list" aria-label="Badges de donjon de ce combat">
		{#each badges as badge, index (badge.badge_type + '-' + (badge.class_name ?? '') + '-' + index)}
			<span class="fight-badge" role="listitem" data-badge-type={badge.badge_type} title={badgeDescription(badge)}>
				<span class="fight-badge-medal" aria-hidden="true">★</span>{badgeLabel(badge)}
			</span>
		{/each}
	</span>
{/if}
