<script lang="ts">
	import BestFightList from '#lib/components/BestFightList.svelte';
	import GuideSection from '#lib/components/GuideSection.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { hideOnError } from '#lib/actions.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let name = $derived(data.classDetails.name);
</script>

<Seo title={`${name} — Meilleurs combats et conseils — Dofight`} description={`Meilleurs combats publiés avec la classe ${name} : classement par durée, tours et niveau, conseils des joueurs et ressources externes.`} />
<p class="detail-back"><a class="muted-link" href="/classes">← Toutes les classes</a></p>
{#if form?.message}<p class="notice" role="status">{form.message}</p>{/if}

<section class="panel guide-hero">
	<div class="guide-hero-main">
		{#if data.classDetails.image}
			<div class="guide-hero-bosses">
				<img src={data.classDetails.image} alt={`Icône de la classe ${name}`} width="64" height="64" loading="lazy" use:hideOnError />
			</div>
		{/if}
		<span class="eyebrow"><span class="dot"></span> Page classe</span>
		<h1>{name}</h1>
		<p>
			{data.best.total} combat{data.best.total === 1 ? '' : 's'} publié{data.best.total === 1 ? '' : 's'} avec cette classe · {data.entries.length} contribution{data.entries.length === 1 ? '' : 's'} communautaire{data.entries.length === 1 ? '' : 's'}
		</p>
		<div class="guide-hero-links">
			<a class="button" href={'/combats?member=' + encodeURIComponent(name)}>Tous les combats avec {name}</a>
			<a class="muted-link" href="/classes">Explorer les autres classes →</a>
		</div>
	</div>
</section>

<BestFightList fights={data.best.fights} total={data.best.total} page={data.best.page} totalPages={data.best.totalPages} criterion={data.criterion} basePath={'/classes/' + data.classDetails.id} emptyText={`Aucun combat publié avec ${name} pour le moment.`} />

<GuideSection entries={data.entries} targetType="class" loggedIn={data.loggedIn} userId={data.userId} admin={data.admin} />
