<script lang="ts">
	import GameIcon from '#lib/components/GameIcon.svelte';
	import GuidePagination from '#lib/components/GuidePagination.svelte';
	import GuideSearch from '#lib/components/GuideSearch.svelte';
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
	<span class="eyebrow"><GameIcon name="ocre" size={23} /> Catalogue communautaire</span>
	<h1>Succès</h1>
	<p>Chaque succès a sa page dédiée : meilleurs combats publiés avec ce succès, conseils des joueurs et ressources externes.</p>
</div>

<GuideSearch action="/succes" query={data.q} label="Rechercher un succès ou un donjon" placeholder="Ex. : Koulosse, sans faute…" />

<p class="result-count">{data.total} succès{data.q ? ` pour « ${data.q} »` : ''}</p>
{#if data.achievements.length}
	<div class="guide-card-grid">
		{#each data.achievements as achievement (achievement.id)}
			<a class="guide-card achievement-card" href={'/succes/' + achievement.id}>
				<span class="guide-card-icon" aria-hidden="true">
					{#if achievement.image}<img src={achievement.image} alt="" width="48" height="48" loading="lazy" use:hideOnError />{:else}<GameIcon name="ocre" size={44} />{/if}
				</span>
				<span class="guide-card-copy">
					<strong>{achievement.name}</strong>
					<small>{achievement.encounter_title} · Voir la page →</small>
				</span>
			</a>
		{/each}
	</div>
	<GuidePagination ariaLabel="Pagination des succès" page={data.page} totalPages={data.totalPages} {pageHref} />
{:else}
	<div class="empty">Aucun succès trouvé pour cette recherche.</div>
{/if}
