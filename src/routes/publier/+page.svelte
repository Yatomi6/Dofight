<script lang="ts">
	import PublicationForm from '#lib/components/PublicationForm.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
</script>

<Seo title="Publier un combat — Dofight" description="Partage un combat DOFUS, sa composition, sa stratégie et sa vidéo avec la communauté." noindex />
<h1 class="sr-only">Publier un combat</h1>
<PublicationForm {data} initialDungeons={data.dungeonOptions} formMessage={form?.message} />
