<script lang="ts">
	import Seo from '#lib/components/Seo.svelte';
	import { hideOnError } from '#lib/actions.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const ranges = [
		{ label: 'Niveaux 1 à 50', min: 1, max: 50 },
		{ label: 'Niveaux 51 à 100', min: 51, max: 100 },
		{ label: 'Niveaux 101 à 150', min: 101, max: 150 },
		{ label: 'Niveaux 151 à 200', min: 151, max: 200 }
	];
	let groups = $derived(
		ranges
			.map((range) => ({
				...range,
				items: data.dungeons.filter((dungeon) => dungeon.level >= range.min && dungeon.level <= range.max)
			}))
			.filter((group) => group.items.length > 0)
	);
</script>

<Seo title="Donjons — Badges, guides et meilleurs combats — Dofight" description="Tous les donjons DOFUS : badges et records, meilleurs combats publiés, conseils des joueurs et ressources externes." />
<p class="detail-back"><a class="muted-link" href="/guides">← Guides</a></p>
<div class="page-heading">
	<span class="eyebrow"><span class="dot"></span> Catalogue communautaire</span>
	<h1>Donjons</h1>
	<p>Chaque donjon a sa page dédiée : badges et records, meilleurs combats publiés, conseils des joueurs et ressources externes.</p>
</div>
{#if groups.length}
	{#each groups as group (group.label)}
		<section class="section" aria-labelledby={'donjons-' + group.min}>
			<div class="section-heading">
				<div>
					<h2 id={'donjons-' + group.min}>{group.label}</h2>
					<p>{group.items.length} donjon{group.items.length === 1 ? '' : 's'}</p>
				</div>
			</div>
			<div class="guide-card-grid">
				{#each group.items as dungeon (dungeon.id)}
					<a class="guide-card" href={'/donjons/' + dungeon.id}>
						<span class="guide-card-bosses" aria-hidden="true">
							{#each dungeon.bosses.slice(0, 3) as boss (boss.name)}
								{#if boss.image}<img src={boss.image} alt="" width="34" height="34" loading="lazy" use:hideOnError />{/if}
							{/each}
						</span>
						<span class="guide-card-copy">
							<strong>{dungeon.title}</strong>
							<small>Niveau {dungeon.level} · Voir la page du donjon →</small>
						</span>
					</a>
				{/each}
			</div>
		</section>
	{/each}
{:else}
	<div class="empty">Aucun donjon disponible pour le moment.</div>
{/if}
