<script lang="ts">
	import Seo from '#lib/components/Seo.svelte';
	import { hideOnError } from '#lib/actions.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	function pageHref(targetPage: number) {
		const params = new URLSearchParams();
		if (data.q) params.set('q', data.q);
		if (targetPage > 1) params.set('page', String(targetPage));
		const query = params.toString();
		return query ? '/succes?' + query : '/succes';
	}
</script>
<Seo title="Succès — Guides et meilleurs combats — Dofight" description="Tous les succès des donjons DOFUS : meilleurs combats publiés, conseils des joueurs et ressources externes." />
<p class="detail-back"><a class="muted-link" href="/guides">← Guides</a></p>
<div class="page-heading">
	<span class="eyebrow"><span class="dot"></span> Catalogue communautaire</span>
	<h1>Succès</h1>
	<p>Chaque succès a sa page dédiée : meilleurs combats publiés avec ce succès, conseils des joueurs et ressources externes.</p>
</div>

<form class="filter-panel guide-search" method="GET" action="/succes">
	<label class="filter-search">Rechercher un succès ou un donjon
		<input name="q" value={data.q} maxlength="120" placeholder="Ex. : Koulosse, sans faute…" />
	</label>
	<button class="button" type="submit">Rechercher</button>
	{#if data.q}<a class="muted-link" href="/succes">Réinitialiser</a>{/if}
</form>

<p class="result-count">{data.total} succès{data.total === 1 ? '' : 's'}{data.q ? ` pour « ${data.q} »` : ''}</p>
{#if data.achievements.length}
	<div class="guide-card-grid">
		{#each data.achievements as achievement (achievement.id)}
			<a class="guide-card" href={'/succes/' + achievement.id}>
				<span class="guide-card-icon" aria-hidden="true">
					{#if achievement.image}<img src={achievement.image} alt="" width="40" height="40" loading="lazy" use:hideOnError />{:else}★{/if}
				</span>
				<span class="guide-card-copy">
					<strong>{achievement.name}</strong>
					<small>{achievement.encounter_title} · Voir la page →</small>
				</span>
			</a>
		{/each}
	</div>
	{#if data.totalPages > 1}
		<nav class="pagination" aria-label="Pagination des succès">
			{#if data.page > 1}<a class="secondary" href={pageHref(data.page - 1)} rel="prev">← Précédent</a>{:else}<span class="secondary disabled" aria-disabled="true">← Précédent</span>{/if}
			<span class="pagination-info">Page {data.page} sur {data.totalPages}</span>
			{#if data.page < data.totalPages}<a class="secondary" href={pageHref(data.page + 1)} rel="next">Suivant →</a>{:else}<span class="secondary disabled" aria-disabled="true">Suivant →</span>{/if}
		</nav>
	{/if}
{:else}
	<div class="empty">Aucun succès trouvé pour cette recherche.</div>
{/if}
