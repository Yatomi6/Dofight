<script lang="ts">
	import PublicationForm from '#lib/components/PublicationForm.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
</script>

<Seo title="Modifier une publication — Dofight" description="Modifie une publication de combat sur Dofight." noindex />
<p class="edit-back"><a class="muted-link" href="/compte">← Mon compte</a></p>
<h1 class="sr-only">Modifier une publication</h1>

{#key data.current.id}
	<PublicationForm {data} initial={data.current} initialDungeon={data.initialDungeon} initialDungeons={data.dungeonOptions} initialScreenshots={data.initialScreenshots} formMessage={form?.message} submitLabel="Enregistrer les modifications" savingLabel="Enregistrement..." />
{/key}
