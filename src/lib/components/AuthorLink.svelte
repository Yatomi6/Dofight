<script lang="ts">
	import AuthorAvatar from './AuthorAvatar.svelte';

	let {
		name,
		avatarUrl = null,
		href = null,
		size = 'sm',
		className = ''
	}: {
		name: string;
		avatarUrl?: string | null;
		href?: string | null;
		size?: 'xs' | 'sm' | 'md' | 'lg';
		className?: string;
	} = $props();
</script>

{#if href}
	<a class="author-inline {className}" {href}><AuthorAvatar {name} {avatarUrl} {size} /><span>{name}</span></a>
{:else}
	<span class="author-inline {className}"><AuthorAvatar {name} {avatarUrl} {size} /><span>{name}</span></span>
{/if}
