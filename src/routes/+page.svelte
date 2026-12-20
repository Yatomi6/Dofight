<script lang="ts">
	import GameIcon from '#lib/components/GameIcon.svelte';
	import FightRow from '#lib/components/FightRow.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { hideOnError } from '#lib/actions.js';

	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	let query = $state('');
</script>

<Seo title="Dofight — Bibliothèque de combats" description="Explore les combats et découvre des compositions adaptées à tes personnages." />

<section class="hero">
	<div class="hero-copy">
		<div class="eyebrow"><GameIcon name="emeraude" size={23} /> Bibliothèque communautaire</div>
		<h1>Le prochain combat<br /> commence ici.</h1>
		<p>Explore les stratégies, compare les compositions et trouve une approche adaptée à tes personnages.</p>
		<form class="search-hero" action="/combats" method="GET">
			<label class="sr-only" for="hero-search">Rechercher un combat</label>
			<span class="search-icon" aria-hidden="true"><GameIcon name="search" size={25} /></span>
			<input id="hero-search" name="q" bind:value={query} placeholder="Rechercher un donjon ou un boss..." />
			<button class="button" type="submit">Rechercher</button>
		</form>
		<div class="hero-links">
			<a href="/combats">Tous les combats <GameIcon name="sword" size={18} /></a><a href="/publier">
				Partager mon expérience <GameIcon name="feather" size={18} />
			</a>
		</div>
	</div>
	<div class="hero-side">
		{#if data.hero.boss?.image || data.hero.characters.length}
			<div class="hero-art" aria-hidden="true">
				{#if data.hero.characters.length}
					<div class="hero-art-party">
						{#each data.hero.characters as character (character.name)}
							<img class="hero-art-character" src={character.image} alt="" width="96" height="158" loading="eager" decoding="async" use:hideOnError />
						{/each}
					</div>
				{/if}
				{#if data.hero.boss?.image}
					<img class="hero-art-boss" src={data.hero.boss.image} alt="" width="108" height="108" loading="eager" decoding="async" use:hideOnError />
				{/if}
			</div>
		{/if}
		<div class="hero-data">
			<div class="data-heading"><span><GameIcon name="book" size={26} />Bibliothèque</span></div>
			<div class="metric-row">
				<div><strong>{data.stats.total_fights}</strong><span>Combats au catalogue</span></div>
				<div><strong>{data.stats.classes.length}</strong><span>Classes représentées</span></div>
			</div>
			<a class="muted-link" href="/statistiques">Voir les statistiques <GameIcon name="statistics" size={19} /></a>
		</div>
	</div>
</section>
<section class="section">
	<div class="section-heading">
		<div>
			<h2><GameIcon name="sunflower" size={32} />Explore Dofight</h2>
			<p>Retrouve les informations dont tu as besoin pour préparer tes combats.</p>
		</div>
	</div>
	<div class="features">
		<a class="feature" href="/combats">
			<span class="feature-icon"><GameIcon name="shield" size={36} /></span>
			<div>
				<h3>Bibliothèque de combats</h3>
				<p>Recherche, filtre et consulte les compositions.</p>
			</div>
		</a>
		<a class="feature" href="/publier">
			<span class="feature-icon amber"><GameIcon name="scroll" size={34} /></span>
			<div>
				<h3>Partager un combat</h3>
				<p>Prépare une publication et décris ta stratégie.</p>
			</div>
		</a>
		<a class="feature" href="/statistiques">
			<span class="feature-icon blue"><GameIcon name="statistics" size={38} /></span>
			<div>
				<h3>Statistiques</h3>
				<p>Observe les classes représentées dans les combats.</p>
			</div>
		</a>
	</div>
</section>
<section class="section">
	<div class="section-heading">
		<div>
			<h2><GameIcon name="sword" size={32} />Derniers combats</h2>
			<p>Parcours les compositions et stratégies disponibles.</p>
		</div>
		<a class="muted-link" href="/combats">Tout voir <GameIcon name="search" size={19} /></a>
	</div>
	<div class="fight-list">
		{#each data.fights as fight (fight.id)}
			<FightRow {fight} />
		{:else}<div class="empty">Aucun combat publié pour le moment.</div>{/each}
	</div>
</section>
