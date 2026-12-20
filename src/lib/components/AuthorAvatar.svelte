<script lang="ts">
	import { hideOnError } from '#lib/actions.js';
	import { displayAvatarUrl } from '#lib/profile.js';

	let {
		name,
		avatarUrl = null,
		size = 'sm'
	}: {
		name: string;
		avatarUrl?: string | null;
		size?: 'xs' | 'sm' | 'md' | 'lg';
	} = $props();

	let initials = $derived(
		name
			.trim()
			.split(/\s+/)
			.slice(0, 2)
			.map((part) => part[0]?.toUpperCase() ?? '')
			.join('') || '?'
	);
	let source = $derived(displayAvatarUrl(avatarUrl));
</script>

<span class="author-avatar author-avatar-{size}" data-initials={initials} aria-hidden="true">
	{#if source}<img src={source} alt="" width="64" height="64" loading="lazy" decoding="async" referrerpolicy="no-referrer" use:hideOnError />{/if}
</span>
