<script lang="ts">
	import questBook from '#lib/assets/quest-book.svg';
	import { filterFights, fightMarkImage, formatDuration } from '#lib/catalogue.js';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	let fights = $derived(data.fights);
	let classes = $derived([...new Set(fights.flatMap((fight) => fight.team))].sort());
	let editedQuery = $state<string | undefined>(undefined);
	let query = $derived(editedQuery ?? page.url.searchParams.get('q') ?? '');
	let member = $state(page.url.searchParams.get('member') ?? '');
	let donjon = $state(page.url.searchParams.get('donjon') ?? '');
	let achievement = $state(page.url.searchParams.get('achievement') ?? '');
	let open = $state(false);
	let activeIndex = $state(-1);
	let dungeonAchievements = $derived(donjon ? (data.achievementsByDungeon[donjon] ?? []) : []);
	let results = $derived(filterFights(fights, { q: query.trim(), member, donjon, achievement }));
	let visibleResults = $derived(results.slice(0, 60));

	function changeDonjon(event: Event & { currentTarget: HTMLSelectElement }) {
		donjon = event.currentTarget.value;
		achievement = '';
	}

	function handleSearch(event: Event & { currentTarget: HTMLInputElement }) {
		editedQuery = event.currentTarget.value;
		open = true;
		activeIndex = -1;
	}

	function selectSuggestion(title: string, encounterId: string) {
		editedQuery = title;
		open = false;
		activeIndex = -1;
		if (donjon && donjon !== encounterId) {
			donjon = '';
			achievement = '';
		}
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape') {
			open = false;
			activeIndex = -1;
		} else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			if (!visibleResults.length) return;
			event.preventDefault();
			open = true;
			const next = activeIndex + (event.key === 'ArrowDown' ? 1 : -1);
			activeIndex = Math.max(0, Math.min(visibleResults.length - 1, next));
			document.getElementById('library-option-' + visibleResults[activeIndex].id)?.scrollIntoView({ block: 'nearest' });
		} else if (event.key === 'Enter' && open) {
			const entry = visibleResults[activeIndex] ?? (visibleResults.length === 1 ? visibleResults[0] : undefined);
			if (entry) {
				event.preventDefault();
				selectSuggestion(entry.title, entry.encounter_id);
			}
		}
	}

	function resetFilters() {
		editedQuery = '';
		member = '';
		donjon = '';
		achievement = '';
		open = false;
		activeIndex = -1;
		if (page.url.search) goto('/combats', { replace: true, reset: false });
	}
</script>
<svelte:head><title>Combats — Dofight</title></svelte:head>
<div class="filter-panel">
	<div class="encounter-search filter-search">
		<label for="library-search">Recherche</label>
		<input id="library-search" type="search" role="combobox" aria-autocomplete="list" aria-expanded={open}
			aria-controls={open ? 'library-suggestions' : undefined}
			aria-activedescendant={open && activeIndex >= 0 ? 'library-option-' + visibleResults[activeIndex]?.id : undefined}
			autocomplete="off" value={query} oninput={handleSearch}
			onfocus={() => { open = true; activeIndex = -1; }}
			onblur={() => { open = false; activeIndex = -1; }}
			onkeydown={handleKeydown}
			placeholder="Nom du donjon ou du boss" />
		{#if open}
			<div class="encounter-suggestions">
				<div class="suggestion-count" role="status">{results.length} résultat{results.length === 1 ? '' : 's'}{results.length > visibleResults.length ? ' · Affine ta recherche pour voir les autres' : ''}</div>
				<div id="library-suggestions" role="listbox" aria-label="Combats proposés">
					{#each visibleResults as fight, index (fight.id)}
						<button type="button" role="option" id={'library-option-' + fight.id}
							aria-selected={fight.title === query.trim()} tabindex="-1"
							class:highlighted={index === activeIndex} onpointerdown={(event) => event.preventDefault()}
							onclick={() => selectSuggestion(fight.title, fight.encounter_id)}>
							<span class="suggestion-main">
								<strong>{fight.title}</strong>
								{#each fight.boss_details as boss}
									<span class="suggestion-boss">
										{#if boss.image}<img src={boss.image} alt="" width="24" height="24" loading="lazy" />{/if}
										<small>{boss.name}</small>
									</span>
								{:else}<small>Donjon{fight.is_demo ? ' · Démo' : ''}</small>{/each}
							</span>
							<span class="suggestion-level">Niv. {fight.level}</span>
						</button>
					{:else}<p class="empty-suggestion">Aucun combat ne correspond à ta recherche.</p>{/each}
				</div>
			</div>
		{/if}
	</div>
	<label>Donjon<select value={donjon} onchange={changeDonjon}><option value="">Tous les donjons</option>{#each data.dungeons as dungeon}<option value={dungeon.id}>{dungeon.title}</option>{/each}</select></label>
	{#if donjon && dungeonAchievements.length}
		<label>Succès<select bind:value={achievement}><option value="">Tous les succès</option>{#each dungeonAchievements as name}<option value={name}>{name}</option>{/each}</select></label>
	{/if}
	<div class="filter-classes" role="group" aria-label="Classe">
		<span class="label-text">Classe</span>
		<div class="filter-chips">
			<button type="button" class="filter-chip" class:current={!member} aria-pressed={!member} onclick={() => { member = ''; }}>Toutes</button>
			{#each classes as name}
				<button type="button" class="filter-chip" class:current={member === name} aria-pressed={member === name} onclick={() => { member = member === name ? '' : name; }}>
					{#if data.classImages[name]}<img src={data.classImages[name]} alt="" width="20" height="20" loading="lazy" />{/if}{name}
				</button>
			{/each}
		</div>
	</div>
	<button class="secondary" onclick={resetFilters}>Réinitialiser</button>
</div>
<p class="result-count" aria-live="polite">{results.length} combat{results.length === 1 ? '' : 's'}</p>
<div class="fight-list">
	{#each results as fight}
		{@const mark = fightMarkImage(fight)}
		<a href={'/combats/' + fight.id} class="fight-row">
			<span class="fight-mark" aria-hidden="true">
				{#if mark}
					<img src={mark} alt="" width="34" height="34" loading="lazy" />
				{:else}
					<img src={questBook} alt="" width="30" height="30" loading="lazy" />
				{/if}
			</span>
			<div class="fight-name">
				<strong>{fight.title}</strong>
				<span>Niveau {fight.level}{fight.is_demo ? ' · Démo' : ''}</span>
			</div>
			<div class="team">{#each fight.team as name}<span>{#if data.classImages[name]}<img src={data.classImages[name]} alt="" width="18" height="18" loading="lazy" />{/if}{name}</span>{/each}</div>
			<span class="fight-meta"><span>{fight.turns} tours</span><span>{formatDuration(fight.duration_seconds)}</span></span>
			<span class="arrow">→</span>
		</a>
	{:else}<div class="empty">Aucun combat trouvé. Essaie une autre recherche ou réinitialise les filtres.</div>{/each}
</div>
