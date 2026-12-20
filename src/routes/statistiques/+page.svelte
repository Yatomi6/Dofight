<script lang="ts">
	import GameIcon from '#lib/components/GameIcon.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import TimelineChart from '#lib/components/TimelineChart.svelte';

	import { hideOnError } from '#lib/actions.js';
	import { formatDuration } from '#lib/catalogue.js';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	let stats = $derived(data.stats);
	let maxDungeonCount = $derived(Math.max(1, ...stats.top_dungeons.map((entry) => entry.count)));
	let avgDuration = $derived(stats.avg_duration_seconds > 0 ? formatDuration(stats.avg_duration_seconds) : '—');
	let plural = (count: number) => (count === 1 ? '' : 's');
	let bossImages = (bosses: { name: string; image: string | null }[]) => bosses.filter((boss): boss is { name: string; image: string } => Boolean(boss.image));
</script>

<Seo title="Statistiques — Dofight" description="Donjons les plus publiés, durées moyennes par classe, donjon, succès, taille de groupe et niveau." />

<h1 class="sr-only">Statistiques</h1>

<section class="stats-cards" aria-label="Résumé">
	<div class="stat-card"><span><GameIcon name="sword" size={24} />Combats publiés</span><strong>{stats.total_fights}</strong></div>
	<div class="stat-card"><span><GameIcon name="time" size={24} />Durée moyenne</span><strong>{avgDuration}</strong></div>
	<div class="stat-card"><span><GameIcon name="shield" size={24} />Classes représentées</span><strong>{stats.durations_by_class.length}</strong></div>
</section>

<section class="panel timeline-panel" aria-labelledby="timeline-title">
	<div class="timeline-head">
		<h2 id="timeline-title"><GameIcon name="feather" size={28} />Évolution des publications</h2>
		<div class="timeline-controls">
			<span class="timeline-mean-legend" aria-hidden="true"><span></span>Moyenne</span>
			<nav class="timeline-tabs" aria-label="Période du graphique">
				{#each data.rangeOptions as option (option.value)}
					<a class="timeline-tab" class:current={option.value === data.range} href={'/statistiques?periode=' + option.value} aria-current={option.value === data.range ? 'true' : undefined}>
						{option.label}
					</a>
				{/each}
			</nav>
		</div>
	</div>
	<TimelineChart points={data.activity} range={data.range} />
</section>

<div class="stats-grid">
	<section class="panel">
		<h2 class="panel-title"><GameIcon name="key" size={26} />Donjons les plus publiés</h2>
		{#if stats.top_dungeons.length}
			<div class="stat-list">
				{#each stats.top_dungeons as entry (entry.id)}
					{@const bosses = bossImages(entry.bosses)}
					<div class="stat-row">
						<div class="stat-main" class:stat-main-icon={bosses.length > 0}>
							{#if bosses.length}
								<div class="stat-bosses">
									{#each bosses as boss (boss.name)}
										<img src={boss.image} alt={boss.name} title={boss.name} width="30" height="30" loading="lazy" use:hideOnError />
									{/each}
								</div>
							{/if}
							<div class="stat-copy">
								<a class="stat-title" href={'/combats?donjon=' + entry.id}>{entry.title}</a>
								<span>Niveau {entry.level}</span>
							</div>
						</div>
						<div class="stat-bar" aria-hidden="true">
							<svg class="stat-bar-meter" viewBox="0 0 100 8" preserveAspectRatio="none">
								<rect class="stat-bar-fill" x="0" y="0" width={(entry.count / maxDungeonCount) * 100} height="8" rx="1" />
							</svg>
						</div>
						<div class="stat-metric"><strong>{entry.count}</strong><span>publication{plural(entry.count)}</span></div>
						<div class="stat-metric">
							<strong>{formatDuration(entry.avg_duration_seconds)}</strong><span>durée moy.</span>
						</div>
					</div>
				{/each}
			</div>
		{:else}
			<div class="empty">Aucun combat communautaire publié pour le moment.</div>
		{/if}
	</section>

	<section class="panel">
		<h2><GameIcon name="time" size={28} />Durées moyennes par donjon</h2>
		{#if stats.durations_by_dungeon.length}
			<div class="stat-list">
				{#each stats.durations_by_dungeon as entry (entry.id)}
					{@const bosses = bossImages(entry.bosses)}
					<div class="stat-row compact">
						<div class="stat-main" class:stat-main-icon={bosses.length > 0}>
							{#if bosses.length}
								<div class="stat-bosses">
									{#each bosses as boss (boss.name)}
										<img src={boss.image} alt={boss.name} title={boss.name} width="30" height="30" loading="lazy" use:hideOnError />
									{/each}
								</div>
							{/if}
							<div class="stat-copy">
								<a class="stat-title" href={'/combats?donjon=' + entry.id}>{entry.title}</a>
								<span>Niveau {entry.level} · {entry.count} combat{plural(entry.count)}</span>
							</div>
						</div>
						<div class="stat-metric">
							<strong>{formatDuration(entry.avg_duration_seconds)}</strong><span>durée moyenne</span>
						</div>
					</div>
				{/each}
			</div>
		{:else}
			<div class="empty">Pas encore assez de combats publiés.</div>
		{/if}
	</section>
</div>

<div class="stats-grid">
	<section class="panel">
		<h2><GameIcon name="sword" size={28} />Durée moyenne par classe</h2>
		{#if stats.durations_by_class.length}
			<div class="table-scroll">
				<table class="stats-table">
					<thead>
						<tr><th scope="col">Classe</th><th scope="col">Combats</th><th scope="col">Durée moyenne</th></tr>
					</thead>
					<tbody>
						{#each stats.durations_by_class as entry (entry.name)}
							<tr>
								<td>
									<span class="bar-label">
										{#if data.classImages[entry.name]}<img class="class-icon" src={data.classImages[entry.name]} alt="" width="22" height="22" loading="lazy" use:hideOnError />{/if}{entry.name}
									</span>
								</td>
								<td>{entry.count}</td>
								<td>{formatDuration(entry.avg_duration_seconds)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else}
			<div class="empty">Aucun combat communautaire publié pour le moment.</div>
		{/if}
	</section>

	<section class="panel">
		<h2><GameIcon name="emeraude" size={28} />Durée moyenne par niveau de donjon</h2>
		{#if stats.durations_by_level.length}
			<div class="table-scroll">
				<table class="stats-table">
					<thead>
						<tr><th scope="col">Niveau</th><th scope="col">Combats</th><th scope="col">Durée moyenne</th></tr>
					</thead>
					<tbody>
						{#each stats.durations_by_level as entry (entry.range)}
							<tr>
								<td>Niveau {entry.range}</td><td>{entry.count}</td><td>{formatDuration(entry.avg_duration_seconds)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else}
			<div class="empty">Pas encore assez de combats publiés.</div>
		{/if}
	</section>
</div>

<div class="stats-grid">
	<section class="panel">
		<h2 class="panel-title"><GameIcon name="ocre" size={26} />Durée moyenne par succès</h2>
		{#if stats.durations_by_achievement.length}
			<div class="table-scroll">
				<table class="stats-table">
					<thead>
						<tr><th scope="col">Succès</th><th scope="col">Combats</th><th scope="col">Durée moyenne</th></tr>
					</thead>
					<tbody>
						{#each stats.durations_by_achievement as entry (entry.id)}
							<tr>
								<td>
									<span class="bar-label">
										{#if entry.image}<img src={entry.image} alt="" width="24" height="24" loading="lazy" use:hideOnError />{/if}{entry.name}
									</span>
								</td>
								<td>{entry.count}</td>
								<td>{formatDuration(entry.avg_duration_seconds)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else}
			<div class="empty">Aucun succès renseigné dans les combats publiés.</div>
		{/if}
	</section>

	<section class="panel">
		<h2 class="panel-title">
			<GameIcon name="bouftou" size={26} />Durée moyenne par taille de groupe
		</h2>
		{#if stats.durations_by_group_size.length}
			<div class="table-scroll">
				<table class="stats-table">
					<thead>
						<tr><th scope="col">Groupe</th><th scope="col">Combats</th><th scope="col">Durée moyenne</th></tr>
					</thead>
					<tbody>
						{#each stats.durations_by_group_size as entry (entry.size)}
							<tr>
								<td>
									<span class="bar-label">
										{entry.size === 1 ? 'Solo (1 personnage)' : entry.size + ' personnages'}
									</span>
								</td>
								<td>{entry.count}</td>
								<td>{formatDuration(entry.avg_duration_seconds)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else}
			<div class="empty">Pas encore assez de combats publiés.</div>
		{/if}
	</section>
</div>
