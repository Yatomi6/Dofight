<script lang="ts">
	import GameIcon from '#lib/components/GameIcon.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { hideOnError } from '#lib/actions.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<Seo title="Guides — Dofight" description="Pages dédiées par donjon, classe et succès : meilleurs combats, conseils des joueurs et ressources externes." />
<h1 class="sr-only">Guides</h1>
<div class="guide-card-grid guide-hub-grid">
	<a class="guide-card guide-hub-card" href="/donjons">
		<span class="guide-hub-art" aria-hidden="true">
			{#if data.hub.dungeonMap || data.hub.dungeonBosses.length}
				{#if data.hub.dungeonMap}<img class="guide-hub-map" src={data.hub.dungeonMap} alt="" width="640" height="450" loading="lazy" decoding="async" use:hideOnError />{/if}
				<span class="guide-hub-bosses">
					{#each data.hub.dungeonBosses as boss, index (boss.name + index)}
						<img src={boss.image} alt="" width="58" height="58" loading="lazy" decoding="async" use:hideOnError />
					{/each}
				</span>
			{:else}
				<span class="guide-card-icon"><GameIcon name="key" size={44} /></span>
			{/if}
		</span>
		<span class="guide-card-copy">
			<strong>Donjons</strong><small> Badges, records, meilleurs combats, conseils et ressources pour chaque donjon. </small>
		</span>
	</a>
	<a class="guide-card guide-hub-card" href="/classes">
		<span class="guide-hub-art" aria-hidden="true">
			{#if data.hub.classes.length}
				{#each data.hub.classes as entry (entry.name)}
					<img class="guide-hub-character" src={entry.image} alt="" width="72" height="116" loading="lazy" decoding="async" use:hideOnError />
				{/each}
			{:else}
				<span class="guide-card-icon"><GameIcon name="sword" size={44} /></span>
			{/if}
		</span>
		<span class="guide-card-copy">
			<strong>Classes</strong><small>Meilleurs combats avec chaque classe, astuces et guides.</small>
		</span>
	</a>
	<a class="guide-card guide-hub-card" href="/succes">
		<span class="guide-hub-art" aria-hidden="true">
			{#if data.hub.achievements.length}
				{#each data.hub.achievements as achievement (achievement.name)}
					<img class="guide-hub-achievement" src={achievement.image} alt="" width="54" height="54" loading="lazy" use:hideOnError />
				{/each}
			{:else}
				<span class="guide-card-icon"><GameIcon name="ocre" size={44} /></span>
			{/if}
		</span>
		<span class="guide-card-copy">
			<strong>Succès</strong><small>Meilleurs combats réussis avec chaque succès et conseils.</small>
		</span>
	</a>
	<a class="guide-card guide-hub-card" href="/palmares">
		<span class="guide-hub-art" aria-hidden="true">
			{#if data.hub.palmares.length}
				{#each data.hub.palmares as entry (entry.name)}
					<img class="guide-hub-character" src={entry.image} alt="" width="72" height="116" loading="lazy" decoding="async" use:hideOnError />
				{/each}
			{:else}
				<span class="guide-card-icon"><GameIcon name="crown" size={44} /></span>
			{/if}
		</span>
		<span class="guide-card-copy">
			<strong>Palmarès</strong><small>Classement des contributeurs par période et combats publiés.</small>
		</span>
	</a>
</div>
<p class="guide-reading"><GameIcon name="book" size={28} /><a href="/guides/analyser-un-combat">Comment analyser un combat de donjon</a> · Une méthode pour comparer deux vidéos et adapter le placement à ton équipe.</p>
