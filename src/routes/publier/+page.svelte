<script lang="ts">
	import PublicationForm from '#lib/components/PublicationForm.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
</script>

<Seo title="Publier un combat — Dofight" description="Partage un combat DOFUS, sa composition, sa stratégie et sa vidéo avec la communauté." noindex />
<div class="page-heading">
	<h1>Publier un combat</h1>
	<p>Partage une composition, une stratégie et une vidéo pour aider la communauté.</p>
</div>
<PublicationForm {data} formMessage={form?.message} />
