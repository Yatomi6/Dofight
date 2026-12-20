<script lang="ts">
	import Seo from '#lib/components/Seo.svelte';
	import { hideOnError } from '#lib/actions.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<Seo title="Classes — Guides et meilleurs combats — Dofight" description="Toutes les classes DOFUS : meilleurs combats publiés, conseils des joueurs et ressources externes." />
<p class="detail-back"><a class="muted-link" href="/guides">← Guides</a></p>
<div class="page-heading">
	<span class="eyebrow"><span class="dot"></span> Catalogue communautaire</span>
	<h1>Classes</h1>
	<p>Chaque classe a sa page dédiée : meilleurs combats publiés avec elle, conseils des joueurs et ressources externes.</p>
</div>
{#if data.classes.length}
	<div class="guide-card-grid">
		{#each data.classes as entry (entry.id)}
			<a class="guide-card" href={'/classes/' + entry.id}>
				<span class="guide-card-icon" aria-hidden="true">
					{#if entry.image}<img src={entry.image} alt="" width="44" height="44" loading="lazy" use:hideOnError />{:else}⚔{/if}
				</span>
				<span class="guide-card-copy">
					<strong>{entry.name}</strong>
					<small>Voir la page de la classe →</small>
				</span>
			</a>
		{/each}
	</div>
{:else}
	<div class="empty">Aucune classe disponible pour le moment.</div>
{/if}
