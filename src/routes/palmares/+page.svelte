<script lang="ts">
	import Seo from '#lib/components/Seo.svelte';
	import { badgeDescription, badgeLabel } from '#lib/badges.js';
	import { formatDuration } from '#lib/catalogue.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let currentPeriod = $derived(data.periods.find((entry) => entry.value === data.period) ?? data.periods[0]);
	let podium = $derived(data.rows.slice(0, 3));
	let plural = (count: number) => count === 1 ? '' : 's';

	function initials(name: string) {
		return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('') || '?';
	}
</script>
<Seo title="Palmarès des contributeurs — Dofight" description="Palmarès des contributeurs Dofight : classement de la semaine, du mois, de l’année (12 mois glissants) et tout temps par combats publiés." />
<p class="detail-back"><a class="muted-link" href="/guides">← Guides</a></p>
<div class="page-heading">
	<span class="eyebrow"><span class="dot"></span> Communauté</span>
	<h1>Palmarès des contributeurs</h1>
	<p>Classement par nombre de combats publiés sur la période ({currentPeriod.description}). En cas d’égalité : favoris reçus, succès partagés puis durée totale publiée.</p>
</div>

<nav class="guide-tabs" aria-label="Périodes du palmarès">
	{#each data.periods as option (option.value)}
		<a class="filter-chip" class:current={option.value === data.period} href={'/palmares?periode=' + option.value} aria-current={option.value === data.period ? 'true' : undefined}>{option.label}</a>
	{/each}
</nav>
<p class="field-hint">Période affichée : {currentPeriod.description.toLowerCase()}.</p>

{#if data.rows.length}
	{#if podium.length}
		<section class="section" aria-labelledby="podium-title">
			<h2 id="podium-title" class="sr-only">Podium</h2>
			<div class="podium-grid">
				{#each podium as row (row.author_id)}
					<a class="podium-card" class:first={row.rank_position === 1} href={'/auteurs/' + row.author_id}>
						<span class="podium-rank">#{row.rank_position}</span>
						<span class="author-avatar" aria-hidden="true">{initials(row.display_name)}</span>
						<strong>{row.display_name}</strong>
						<span>{row.fight_count} combat{plural(row.fight_count)} publié{plural(row.fight_count)}</span>
						<small>{row.dungeon_count} donjon{plural(row.dungeon_count)} · {row.achievement_count} succès · {row.favorite_count} favori{plural(row.favorite_count)}</small>
					</a>
				{/each}
			</div>
		</section>
	{/if}

	<section class="panel" aria-labelledby="classement-title">
		<h2 id="classement-title">Classement complet — {currentPeriod.label}</h2>
		<div class="table-scroll">
			<table class="stats-table leaderboard-table">
				<thead>
					<tr>
						<th scope="col">Rang</th>
						<th scope="col">Contributeur</th>
						<th scope="col">Combats</th>
						<th scope="col">Donjons</th>
						<th scope="col">Succès</th>
						<th scope="col">Favoris reçus</th>
						<th scope="col">Durée totale</th>
					</tr>
				</thead>
				<tbody>
					{#each data.rows as row (row.author_id)}
						<tr>
							<td><strong>#{row.rank_position}</strong></td>
							<td><a class="muted-link" href={'/auteurs/' + row.author_id}>{row.display_name}</a></td>
							<td>{row.fight_count}</td>
							<td>{row.dungeon_count}</td>
							<td>{row.achievement_count}</td>
							<td>{row.favorite_count}</td>
							<td>{formatDuration(row.total_duration_seconds)}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</section>
{:else}
	<div class="empty">Aucun combat publié sur cette période. Essaie une autre période ou publie un combat.</div>
{/if}

<section class="panel badge-leaderboard" aria-labelledby="badges-palmares-title">
	<div class="panel-heading-row">
		<div>
			<h2 id="badges-palmares-title">Palmarès des badges de donjon</h2>
			<p class="field-hint">Records actuels des donjons, toutes périodes confondues : {data.badgeCount} badge{plural(data.badgeCount)} attribué{plural(data.badgeCount)}.</p>
		</div>
		<a class="muted-link" href="/donjons">Voir les donjons →</a>
	</div>
	{#if data.badgeHolders.length}
		<div class="table-scroll">
			<table class="stats-table badge-holder-table">
				<thead>
					<tr>
						<th scope="col">Rang</th>
						<th scope="col">Contributeur</th>
						<th scope="col">Badges</th>
						<th scope="col">Records détenus</th>
					</tr>
				</thead>
				<tbody>
					{#each data.badgeHolders as holder, index (holder.author_id ?? 'auteur-supprime')}
						<tr>
							<td><strong>#{index + 1}</strong></td>
							<td>{#if holder.author_id}<a class="muted-link" href={'/auteurs/' + holder.author_id}>{holder.author_name}</a>{:else}{holder.author_name}{/if}</td>
							<td>{holder.count}</td>
							<td>
								<span class="badge-holder-records">
									{#each holder.badges as badge, badgeIndex (badge.fight_id + '-' + badge.badge_type + '-' + (badge.class_id ?? '') + '-' + badgeIndex)}
										<span class="badge-holder-record">
											<a class="muted-link" href={'/combats/' + badge.fight_id} title={badgeDescription(badge)}>{badgeLabel(badge)}</a>
											<span class="badge-holder-dungeon"> — <a class="muted-link" href={'/donjons/' + badge.encounter_id}>{badge.encounter_title}</a></span>
										</span>{#if badgeIndex < holder.badges.length - 1}<span aria-hidden="true"> · </span>{/if}
									{/each}
								</span>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{:else}
		<p class="field-hint">Aucun badge de donjon attribué pour le moment.</p>
	{/if}
</section>
