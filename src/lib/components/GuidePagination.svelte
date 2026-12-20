<script lang="ts">
	let {
		ariaLabel,
		page,
		totalPages,
		pageHref
	}: {
		ariaLabel: string;
		page: number;
		totalPages: number;
		pageHref: (targetPage: number) => string;
	} = $props();
</script>

{#if totalPages > 1}
	<nav class="pagination" aria-label={ariaLabel}>
		{#if page > 1}<a class="secondary" href={pageHref(page - 1)} rel="prev">← Précédent</a>{:else}<span class="secondary disabled" aria-disabled="true"> ← Précédent </span>{/if}
		<span class="pagination-info">Page {page} sur {totalPages}</span>
		{#if page < totalPages}<a class="secondary" href={pageHref(page + 1)} rel="next"> Suivant → </a>{:else}<span class="secondary disabled" aria-disabled="true">Suivant →</span>{/if}
	</nav>
{/if}
