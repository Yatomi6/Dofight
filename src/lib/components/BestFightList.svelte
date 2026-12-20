<script lang="ts">
	import GameIcon from '#lib/components/GameIcon.svelte';
	import FightRow from '#lib/components/FightRow.svelte';
	import { BEST_FIGHT_CRITERIA, type BestFightCriterion } from '#lib/explore.js';
	import type { Fight } from '#lib/catalogue.js';

	let {
		fights = [],
		total = 0,
		page = 1,
		totalPages = 1,
		criterion,
		basePath,
		emptyTitle = 'Aucun combat publié',
		emptyText = 'Aucun combat publié pour cet élément pour le moment.'
	}: {
		fights: Fight[];
		total: number;
		page: number;
		totalPages: number;
		criterion: BestFightCriterion;
		basePath: string;
		emptyTitle?: string;
		emptyText?: string;
	} = $props();

	let currentCriterion = $derived(BEST_FIGHT_CRITERIA.find((entry) => entry.value === criterion) ?? BEST_FIGHT_CRITERIA[0]);

	function criterionHref(value: BestFightCriterion) {
		return `${basePath}?critere=${value}`;
	}

	function pageHref(targetPage: number) {
		const params = new URLSearchParams();
		params.set('critere', criterion);
		if (targetPage > 1) params.set('page', String(targetPage));
		return `${basePath}?${params.toString()}`;
	}
</script>

<section class="panel best-fights-panel" aria-labelledby="best-fights-title">
	<div class="panel-heading-row">
		<div>
			<h2 id="best-fights-title"><GameIcon name="crown" size={28} />Meilleurs combats</h2>
			<p class="field-hint">{currentCriterion.description}</p>
		</div>
		<span class="sample">{total} combat{total === 1 ? '' : 's'} publié{total === 1 ? '' : 's'}</span>
	</div>
	<nav class="guide-tabs" aria-label="Critères de classement des combats">
		{#each BEST_FIGHT_CRITERIA as option (option.value)}
			<a class="filter-chip" class:current={option.value === criterion} href={criterionHref(option.value)} aria-current={option.value === criterion ? 'true' : undefined}>
				{option.label}
			</a>
		{/each}
	</nav>
	{#if fights.length}
		<div class="fight-list best-fight-list">
			{#each fights as fight (fight.id)}
				<FightRow {fight} />
			{/each}
		</div>
	{:else}
		<div class="empty">
			<strong>{emptyTitle}</strong>
			<p>{emptyText}</p>
		</div>
	{/if}
	{#if totalPages > 1}
		<nav class="pagination" aria-label="Pagination des meilleurs combats">
			{#if page > 1}
				<a class="secondary" href={pageHref(page - 1)} rel="prev">← Précédent</a>
			{:else}
				<span class="secondary disabled" aria-disabled="true">← Précédent</span>
			{/if}
			<span class="pagination-info">Page {page} sur {totalPages}</span>
			{#if page < totalPages}
				<a class="secondary" href={pageHref(page + 1)} rel="next">Suivant →</a>
			{:else}
				<span class="secondary disabled" aria-disabled="true">Suivant →</span>
			{/if}
		</nav>
	{/if}
</section>
