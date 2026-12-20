<script lang="ts">
	import GameIcon from '#lib/components/GameIcon.svelte';
	import BestFightList from '#lib/components/BestFightList.svelte';
	import GuideSection from '#lib/components/GuideSection.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { hideOnError, imageFallback } from '#lib/actions.js';
	import { classCharacterImage } from '#lib/gameImages.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let name = $derived(data.classDetails.name);
	let character = $derived(classCharacterImage(data.classDetails.image));
</script>

<Seo title={`${name} — Meilleurs combats et conseils — Dofight`} description={`Meilleurs combats publiés avec la classe ${name} : classement par durée, tours et niveau, conseils des joueurs et ressources externes.`} />
<p class="detail-back"><a class="muted-link" href="/classes">← Toutes les classes</a></p>
{#if form?.message}<p class="notice" role="status">{form.message}</p>{/if}

<section class="panel guide-hero" class:class-hero-single={!character}>
	<div class="guide-hero-main">
		<div class="class-hero-heading">
			{#if data.classDetails.image}
				<span class="class-hero-head">
					<img src={data.classDetails.image} alt={`Icône de la classe ${name}`} width="48" height="48" loading="lazy" use:hideOnError />
				</span>
			{/if}
			<span class="eyebrow"><GameIcon name="sword" size={23} /> Page classe</span>
		</div>
		<h1>{name}</h1>
		<p>
			{data.best.total} combat{data.best.total === 1 ? '' : 's'} publié{data.best.total === 1 ? '' : 's'} avec cette classe · {data.entries.length} contribution{data.entries.length === 1 ? '' : 's'} communautaire{data.entries.length === 1 ? '' : 's'}
		</p>
		<div class="guide-hero-links">
			<a class="button" href={'/combats?member=' + encodeURIComponent(name)}>Tous les combats avec {name}</a>
			<a class="muted-link" href="/classes">Explorer les autres classes →</a>
		</div>
	</div>
	{#if character}
		<div class="class-hero-art" aria-hidden="true">
			<img class="class-hero-character" src={character} alt="" width="150" height="270" loading="lazy" decoding="async" use:imageFallback={data.classDetails.image} />
		</div>
	{/if}
</section>

<BestFightList fights={data.best.fights} total={data.best.total} page={data.best.page} totalPages={data.best.totalPages} criterion={data.criterion} basePath={'/classes/' + data.classDetails.id} emptyText={`Aucun combat publié avec ${name} pour le moment.`} />

<GuideSection entries={data.entries} targetType="class" loggedIn={data.loggedIn} userId={data.userId} admin={data.admin} />
