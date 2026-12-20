<script lang="ts">
	import GameIcon from '#lib/components/GameIcon.svelte';
	import BestFightList from '#lib/components/BestFightList.svelte';
	import GuideSection from '#lib/components/GuideSection.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { hideOnError } from '#lib/actions.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let name = $derived(data.achievement.name);
	let dungeonTitle = $derived(data.dungeon.encounter.title);
	let libraryHref = $derived('/combats?donjon=' + data.dungeon.encounter.id + '&achievement=' + encodeURIComponent(name));
</script>

<Seo title={`${name} — Meilleurs combats et conseils — Dofight`} description={`Succès ${name} (${dungeonTitle}) : meilleurs combats publiés, conseils des joueurs et ressources externes.`} />
<p class="detail-back"><a class="muted-link" href="/succes">← Tous les succès</a></p>
{#if form?.message}<p class="notice" role="status">{form.message}</p>{/if}

<section class="panel guide-hero">
	<div class="guide-hero-main">
		{#if data.achievement.image}
			<div class="achievement-hero-icon">
				<img src={data.achievement.image} alt={`Icône du succès ${name}`} width="70" height="70" loading="lazy" use:hideOnError />
			</div>
		{/if}
		<span class="eyebrow"><GameIcon name="turquoise" size={23} /> Page succès</span>
		<h1>{name}</h1>
		<p>
			Donjon : <a class="muted-link" href={'/donjons/' + data.dungeon.encounter.id}>{dungeonTitle}</a> · {data.best.total} combat{data.best.total === 1 ? '' : 's'} publié{data.best.total === 1 ? '' : 's'} avec ce succès
		</p>
		<div class="guide-hero-links">
			<a class="button" href={libraryHref}>Tous les combats avec ce succès</a>
			<a class="muted-link" href={'/donjons/' + data.dungeon.encounter.id}>Voir la page du donjon →</a>
		</div>
	</div>
	{#if data.dungeon.bosses.length}
		<div class="guide-hero-side">
			<h2><GameIcon name="minotoror" size={28} />Boss du donjon</h2>
			<div class="boss-list">
				{#each data.dungeon.bosses as boss (boss.name)}
					<a class="boss-card" href={'/combats?q=' + encodeURIComponent(boss.name)} title={'Voir les combats avec ' + boss.name}>
						{#if boss.image}<img src={boss.image} alt="" width="40" height="40" loading="lazy" use:hideOnError />{/if}{boss.name}
					</a>
				{/each}
			</div>
		</div>
	{/if}
</section>

<BestFightList fights={data.best.fights} total={data.best.total} page={data.best.page} totalPages={data.best.totalPages} criterion={data.criterion} basePath={'/succes/' + data.achievement.id} emptyText={`Aucun combat publié avec le succès ${name} pour le moment.`} />

<GuideSection entries={data.entries} targetType="achievement" loggedIn={data.loggedIn} userId={data.userId} admin={data.admin} />
