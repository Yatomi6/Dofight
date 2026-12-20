<script lang="ts">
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

<section class="panel guide-hero">
	<div class="guide-hero-main">
		{#if data.dungeon.bosses.some((boss) => boss.image)}
			<div class="guide-hero-bosses">
				{#each data.dungeon.bosses as boss (boss.name)}
					{#if boss.image}<img src={boss.image} alt={`Boss ${boss.name}`} width="54" height="54" loading="lazy" use:hideOnError />{/if}
				{/each}
			</div>
		{/if}
		<span class="eyebrow"><span class="dot"></span> Page donjon</span>
		<h1>{title}</h1>
		<p>
			Niveau {data.dungeon.encounter.level} · {total} combat{total === 1 ? '' : 's'} publié{total === 1 ? '' : 's'} · {data.entries.length} contribution{data.entries.length === 1 ? '' : 's'} communautaire{data.entries.length === 1 ? '' : 's'}
		</p>
		<div class="guide-hero-links">
			<a class="button" href={'/combats?donjon=' + data.dungeon.encounter.id}>Tous les combats du donjon</a>
			<a class="muted-link" href="/donjons">Explorer les autres donjons →</a>
		</div>
	</div>
	{#if data.dungeon.achievements.length}
		<div class="guide-hero-side">
			<h2>Succès du donjon</h2>
			<div class="achievement-list detail-achievements">
				{#each data.dungeon.achievements as achievement (achievement.id)}
					<a class="achievement-chip" href={'/succes/' + achievement.id} title={'Voir la page du succès ' + achievement.name}>
						{#if achievement.image}<img src={achievement.image} alt="" width="26" height="26" loading="lazy" use:hideOnError />{/if}{achievement.name}
					</a>
				{/each}
			</div>
		</div>
	{/if}
</section>

{#if hasDungeonBadges(data.badges)}
	<DungeonBadges badges={data.badges} />
{/if}

<BestFightList fights={data.best.fights} total={data.best.total} page={data.best.page} totalPages={data.best.totalPages} criterion={data.criterion} basePath={'/donjons/' + data.dungeon.encounter.id} emptyText={`Aucun combat publié pour ${title} pour le moment.`} />

<GuideSection entries={data.entries} targetType="dungeon" loggedIn={data.loggedIn} userId={data.userId} admin={data.admin} />
