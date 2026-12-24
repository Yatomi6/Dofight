<script lang="ts">
	import ProjectHeading from '#lib/components/ProjectHeading.svelte';
	import PublicationForm from '#lib/components/PublicationForm.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
</script>

<Seo title="Publier un combat — Dofight" description="Partage un combat DOFUS, sa composition, sa stratégie et sa vidéo avec la communauté." noindex />
<div class="publish-page">
	<ProjectHeading scene="team" title="Publier un combat" intro="Partage une victoire utile à la communauté : donjon, composition, durée, vidéo et repères stratégiques. Ton brouillon est conservé localement pendant que tu remplis le formulaire." />
	<PublicationForm {data} initialDungeons={data.dungeonOptions} formMessage={form?.message} />
</div>
