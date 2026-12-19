<script lang="ts">
	import PublicationForm from '#lib/components/PublicationForm.svelte';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>Modifier une publication — Dofight</title></svelte:head>
<p class="edit-back"><a class="muted-link" href="/compte">← Mon compte</a></p>

{#key data.current.id}
	<PublicationForm {data} initial={data.current} initialDungeon={data.initialDungeon} formMessage={form?.message} submitLabel="Enregistrer les modifications" savingLabel="Enregistrement..." />
{/key}
