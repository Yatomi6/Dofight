<script lang="ts">
	import GameIcon from '#lib/components/GameIcon.svelte';
	import BestFightList from '#lib/components/BestFightList.svelte';
	import DungeonBadges from '#lib/components/DungeonBadges.svelte';
	import GuideSection from '#lib/components/GuideSection.svelte';
	import { hasDungeonBadges } from '#lib/badges.js';
	import Seo from '#lib/components/Seo.svelte';
	import { hideOnError } from '#lib/actions.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let title = $derived(data.dungeon.encounter.title);
	let total = $derived(data.best.total);
</script>

<Seo title={`${title} — Meilleurs combats, badges et conseils — Dofight`} description={`Meilleurs combats publiés pour ${title} (niveau ${data.dungeon.encounter.level}) : classement par durée, tours et niveau, badges de vitesse, de niveau le plus bas et de moins de tours, conseils des joueurs et ressources externes.`} />
<p class="detail-back"><a class="muted-link" href="/donjons">← Tous les donjons</a></p>
{#if form?.message}<p class="notice" role="status">{form.message}</p>{/if}

<section class="panel guide-hero dungeon-hero" class:dungeon-hero-single={!data.art.mapUrl && !data.art.key && !data.dungeon.achievements.length}>
	<div class="guide-hero-main">
		{#if data.dungeon.bosses.length}
			<div class="boss-showcase" aria-label="Boss du donjon">
				{#each data.dungeon.bosses as boss (boss.name)}
					<div class="boss-showcase-item">
						{#if boss.image}
							<span class="boss-showcase-art"><img src={boss.image} alt="" width="58" height="58" loading="lazy" use:hideOnError /></span>
						{/if}
						<span class="boss-showcase-name">{boss.name}</span>
					</div>
				{/each}
			</div>
		{/if}
		<span class="eyebrow"><GameIcon name="iceKey" size={23} /> Page donjon</span>
		<h1>{title}</h1>
		<p>
			Niveau {data.dungeon.encounter.level} · {total} combat{total === 1 ? '' : 's'} publié{total === 1 ? '' : 's'} · {data.entries.length} contribution{data.entries.length === 1 ? '' : 's'} communautaire{data.entries.length === 1 ? '' : 's'}
		</p>
		<div class="guide-hero-links">
			<a class="button" href={'/combats?donjon=' + data.dungeon.encounter.id}>Tous les combats du donjon</a>
			<a class="muted-link" href="/donjons">Explorer les autres donjons →</a>
		</div>
	</div>
	{#if data.art.mapUrl || data.art.key || data.dungeon.achievements.length}
		<div class="guide-hero-side">
			{#if data.art.mapUrl}
				<figure class="dungeon-map-card">
					<img src={data.art.mapUrl} alt={`Aperçu de la carte du donjon ${title}`} width="640" height="450" decoding="async" use:hideOnError />
				</figure>
			{/if}
			{#if data.art.key}
				<div class="dungeon-key">
					<img src={data.art.key.image} alt="" width="34" height="34" loading="lazy" use:hideOnError />
					<span><span class="dungeon-key-label">Clé du donjon</span>{data.art.key.name}</span>
				</div>
			{/if}
			{#if data.dungeon.achievements.length}
				<h2><GameIcon name="ocre" size={28} />Succès du donjon</h2>
				<div class="achievement-list detail-achievements">
					{#each data.dungeon.achievements as achievement (achievement.id)}
						<a class="achievement-chip" href={'/succes/' + achievement.id} title={'Voir la page du succès ' + achievement.name}>
							{#if achievement.image}<img src={achievement.image} alt="" width="26" height="26" loading="lazy" use:hideOnError />{/if}{achievement.name}
						</a>
					{/each}
				</div>
			{/if}
		</div>
	{/if}
</section>

{#if data.art.monsters.length}
	<section class="panel dungeon-bestiary" aria-labelledby="dungeon-bestiary-title">
		<div class="panel-heading-row">
			<div>
				<h2 id="dungeon-bestiary-title"><GameIcon name="oak" size={28} />Monstres du donjon</h2>
				<p class="field-hint">Les créatures qui gardent ce donjon.</p>
			</div>
			<span class="sample">{data.art.monsters.length} monstre{data.art.monsters.length === 1 ? '' : 's'}</span>
		</div>
		<ul class="monster-grid">
			{#each data.art.monsters as monster (monster.name)}
				<li class="monster-card">
					<img src={monster.image} alt="" width="46" height="46" loading="lazy" use:hideOnError />
					<span>{monster.name}</span>
				</li>
			{/each}
		</ul>
	</section>
{/if}

{#if hasDungeonBadges(data.badges)}
	<DungeonBadges badges={data.badges} />
{/if}

<BestFightList fights={data.best.fights} total={data.best.total} page={data.best.page} totalPages={data.best.totalPages} criterion={data.criterion} basePath={'/donjons/' + data.dungeon.encounter.id} emptyText={`Aucun combat publié pour ${title} pour le moment.`} />

<GuideSection entries={data.entries} targetType="dungeon" loggedIn={data.loggedIn} userId={data.userId} admin={data.admin} />
