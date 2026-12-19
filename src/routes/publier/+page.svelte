<script lang="ts">
	import PublicationForm from '#lib/components/PublicationForm.svelte';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>Publier un combat — Dofight</title></svelte:head>
<PublicationForm {data} formMessage={form?.message} />
