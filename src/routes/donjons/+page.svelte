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
		return query ? '/donjons?' + query : '/donjons';
	}
</script>

<Seo title="Donjons — Badges, guides et meilleurs combats — Dofight" description="Tous les donjons DOFUS : badges et records, meilleurs combats publiés, conseils des joueurs et ressources externes." />
<p class="detail-back"><a class="muted-link" href="/guides">← Guides</a></p>
<div class="page-heading">
	<span class="eyebrow"><GameIcon name="key" size={23} /> Catalogue communautaire</span>
	<h1>Donjons</h1>
	<p>Chaque donjon a sa page dédiée : badges et records, meilleurs combats publiés, conseils des joueurs et ressources externes.</p>
</div>

<GuideSearch action="/donjons" query={data.q} label="Rechercher un donjon ou un boss" placeholder="Ex. : Grange, Koulosse…" />

<p class="result-count">{data.total} donjon{data.total === 1 ? '' : 's'}{data.q ? ` pour « ${data.q} »` : ''}</p>
{#if data.dungeons.length}
	<div class="guide-card-grid dungeon-card-grid">
		{#each data.dungeons as dungeon (dungeon.id)}
			{@const bossImages = dungeon.bosses.filter((boss): boss is { name: string; image: string } => Boolean(boss.image)).slice(0, 3)}
			<a class="guide-card dungeon-card" href={'/donjons/' + dungeon.id}>
				<span class="dungeon-card-art" aria-hidden="true">
					{#if dungeon.mapUrl}<img class="dungeon-card-map" src={dungeon.mapUrl} alt="" width="640" height="450" loading="lazy" decoding="async" use:hideOnError />{/if}
					{#if bossImages.length}
						<span class="dungeon-card-bosses">
							{#each bossImages as boss (boss.name)}
								<img src={boss.image} alt="" width="54" height="54" loading="lazy" use:hideOnError />
							{/each}
						</span>
					{/if}
					{#if !dungeon.mapUrl && !bossImages.length}<span class="guide-card-icon"><GameIcon name="key" size={44} /></span>{/if}
				</span>
				<span class="guide-card-copy">
					<strong>{dungeon.title}</strong>
					<small>Niveau {dungeon.level} · Voir la page du donjon →</small>
				</span>
			</a>
		{/each}
	</div>
	<GuidePagination ariaLabel="Pagination des donjons" page={data.page} totalPages={data.totalPages} {pageHref} />
{:else}
	<div class="empty">{data.q ? 'Aucun donjon trouvé pour cette recherche.' : 'Aucun donjon disponible pour le moment.'}</div>
{/if}
