<script lang="ts">
	import GameIcon from '#lib/components/GameIcon.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { hideOnError, imageFallback } from '#lib/actions.js';
	import { classCharacterImage } from '#lib/gameImages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<Seo title="Classes — Guides et meilleurs combats — Dofight" description="Toutes les classes DOFUS : meilleurs combats publiés, conseils des joueurs et ressources externes." />
<p class="detail-back"><a class="muted-link" href="/guides">← Guides</a></p>
<div class="page-heading">
	<span class="eyebrow"><GameIcon name="shield" size={23} /> Catalogue communautaire</span>
	<h1>Classes</h1>
	<p>Chaque classe a sa page dédiée : meilleurs combats publiés avec elle, conseils des joueurs et ressources externes.</p>
</div>
{#if data.classes.length}
	<div class="guide-card-grid class-card-grid">
		{#each data.classes as entry (entry.id)}
			{@const character = classCharacterImage(entry.image)}
			<a class="guide-card class-card" href={'/classes/' + entry.id}>
				<span class="class-card-art" aria-hidden="true">
					{#if character}
						<img class="class-card-character" src={character} alt="" width="86" height="132" loading="lazy" decoding="async" use:imageFallback={entry.image} />
					{:else if entry.image}
						<img class="class-card-head" src={entry.image} alt="" width="54" height="54" loading="lazy" use:hideOnError />
					{:else}
						<GameIcon name="sword" size={52} />
					{/if}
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
