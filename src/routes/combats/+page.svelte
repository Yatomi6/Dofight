<script lang="ts">
	import questBook from '#lib/assets/quest-book.svg';
	import { filterFights, fightMarkImage, formatDuration } from '#lib/catalogue.js';
	import { replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	let fights = $derived(data.fights);
	let classes = $derived([...new Set(fights.flatMap((fight) => fight.team))].sort());
	const urlQuery = $derived(page.url.searchParams.get('q') ?? '');
	const urlMember = $derived(page.url.searchParams.get('member') ?? '');
	const urlDonjon = $derived(page.url.searchParams.get('donjon') ?? '');
	const urlAchievement = $derived(page.url.searchParams.get('achievement') ?? '');
	const knownDonjon = $derived(urlDonjon && fights.some((fight) => fight.encounter_id === urlDonjon) ? urlDonjon : '');
	const selectedDungeonTitle = $derived(knownDonjon ? (fights.find((fight) => fight.encounter_id === knownDonjon)?.title ?? '') : '');
	let query = $derived(urlQuery || selectedDungeonTitle);
	let dungeonAchievements = $derived(knownDonjon ? (data.achievementsByDungeon[knownDonjon] ?? []) : []);
	let achievement = $derived(knownDonjon && dungeonAchievements.includes(urlAchievement) ? urlAchievement : '');
	let results = $derived(filterFights(fights, { q: urlQuery.trim(), member: urlMember, donjon: knownDonjon, achievement }));
	let suggestions = $derived(results.filter((fight, index, list) => list.findIndex((entry) => entry.encounter_id === fight.encounter_id) === index));
	let visibleResults = $derived(suggestions.slice(0, 60));
	let open = $state(false);
	let activeIndex = $state(-1);

	function setFilters(changes: { q?: string; member?: string; donjon?: string; achievement?: string }) {
		const next = new URL(page.url.href);
		const values = {
			q: changes.q ?? (page.url.searchParams.get('q') ?? ''),
			member: changes.member ?? (page.url.searchParams.get('member') ?? ''),
			donjon: changes.donjon ?? knownDonjon,
			achievement: changes.achievement ?? (knownDonjon ? achievement : '')
		};
		for (const [key, value] of Object.entries(values)) {
			if (value) next.searchParams.set(key, value);
			else next.searchParams.delete(key);
		}
		if (next.href !== page.url.href) void replaceState(next, page.state);
	}

	function handleSearch(event: Event & { currentTarget: HTMLInputElement }) {
		const value = event.currentTarget.value;
		const editedDungeon = Boolean(knownDonjon) && value !== query;
		setFilters(editedDungeon ? { q: value, donjon: '', achievement: '' } : { q: value });
		open = true;
		activeIndex = -1;
	}

	function selectSuggestion(title: string, encounterId: string) {
		setFilters({ q: title, donjon: encounterId, achievement: '' });
		open = false;
		activeIndex = -1;
	}

	function clearDungeon() {
		setFilters({ q: '', donjon: '', achievement: '' });
		open = false;
		activeIndex = -1;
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
		setFilters({ q: '', member: '', donjon: '', achievement: '' });
		open = false;
		activeIndex = -1;
	}
</script>
<svelte:head><title>Combats — Dofight</title></svelte:head>
<div class="filter-panel">
	{#if knownDonjon}
		<div class="selected-dungeon">
			<span class="label-text">Donjon sélectionné</span>
			<strong>{selectedDungeonTitle}</strong>
			<button type="button" class="filter-chip" onclick={clearDungeon}>Retirer</button>
		</div>
	{/if}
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
					{#each visibleResults as fight, index (fight.encounter_id)}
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
	{#if knownDonjon && dungeonAchievements.length}
		<label>Succès<select value={achievement} onchange={(event) => setFilters({ achievement: event.currentTarget.value })}><option value="">Tous les succès</option>{#each dungeonAchievements as name}<option value={name}>{name}</option>{/each}</select></label>
	{/if}
	<div class="filter-classes" role="group" aria-label="Classe">
		<span class="label-text">Classe</span>
		<div class="filter-chips">
			<button type="button" class="filter-chip" class:current={!urlMember} aria-pressed={!urlMember} onclick={() => setFilters({ member: '' })}>Toutes</button>
			{#each classes as name}
				<button type="button" class="filter-chip" class:current={urlMember === name} aria-pressed={urlMember === name} onclick={() => setFilters({ member: urlMember === name ? '' : name })}>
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
