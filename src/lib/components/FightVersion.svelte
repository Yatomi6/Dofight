<script lang="ts">
	let { version }: { version: string | null | undefined } = $props();
</script>

<span class="fight-version">Version {version ?? 'non renseignée'}</span>
