<script lang="ts">
	import PublicationForm from '#lib/components/PublicationForm.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
</script>

<Seo title="Modifier une publication — Dofight" description="Modifie une publication de combat sur Dofight." noindex />
<p class="edit-back"><a class="muted-link" href="/compte">← Mon compte</a></p>
<div class="page-heading">
	<h1>Modifier une publication</h1>
</div>

{#key data.current.id}
	<PublicationForm {data} initial={data.current} initialDungeon={data.initialDungeon} formMessage={form?.message} submitLabel="Enregistrer les modifications" savingLabel="Enregistrement..." />
{/key}
