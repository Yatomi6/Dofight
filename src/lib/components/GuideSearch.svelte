<script lang="ts">
	let {
		action,
		query,
		label,
		placeholder
	}: {
		action: string;
		query: string;
		label: string;
		placeholder: string;
	} = $props();
</script>

<form class="filter-panel guide-search" method="GET" {action}>
	<label class="filter-search">
		{label}
		<input name="q" value={query} maxlength="120" {placeholder} />
	</label>
	<button class="button" type="submit">Rechercher</button>
	{#if query}<a class="muted-link" href={action}>Réinitialiser</a>{/if}
</form>
