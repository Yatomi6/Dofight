<script lang="ts">
	import FightRow from '#lib/components/FightRow.svelte';
	import SearchCombobox from '#lib/components/SearchCombobox.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { hideOnError } from '#lib/actions.js';
	import { addFightSort, fightSortKey, fightSortLabel, fightSortOptions, isFightSort, normalize, removeFightSort, setFightSort, type Fight, type FightSuggestion, type FightSort } from '#lib/catalogue.js';
	import { createSearchCache } from '#lib/searchCache.js';
	import { goto, replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import { onDestroy, tick, untrack } from 'svelte';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();

	type FilterChanges = {
		q?: string;
		members?: string[];
		donjon?: string;
		achievement?: string;
		tri?: FightSort[];
		page?: number;
	};
	type LibrarySearchResponse = {
		fights: Fight[];
		total: number;
		page: number;
		totalPages: number;
		limit: number;
		suggestions: FightSuggestion[];
		suggestionTotal: number;
		selectedDungeon: { id: string; title: string } | null;
		dungeonAchievements: string[];
		filters: { q: string; members: string[]; donjon: string; achievement: string; tri: FightSort[] };
	};

	function suggestionsFromFights(fights: Fight[]) {
		const seen = new Set<string>();
		const result: FightSuggestion[] = [];
		for (const fight of fights) {
			if (seen.has(fight.encounter_id)) continue;
			seen.add(fight.encounter_id);
			result.push({
				id: fight.id, title: fight.title, level: fight.level,
				encounter_id: fight.encounter_id, boss_details: fight.boss_details ?? []
			});
		}
		return result;
	}

	const searchCache = createSearchCache<LibrarySearchResponse>(24, 30_000);
	const prefetchedUrls = new Set<string>();
	let localCatalog: Fight[] | undefined;
	let localCatalogAt = 0;
	let failedChanges: FilterChanges | undefined;
	let pendingSorts = $state<FightSort[] | null>(null);
	const sorts = $derived<FightSort[]>(pendingSorts ?? data.filters.tri);
	const usedSortKeys = $derived(new Set(sorts.map((value) => fightSortKey(value))));
	const addableSorts = $derived(fightSortOptions.filter((option) => !usedSortKeys.has(option.key)));
	let viewFights = $state<Fight[]>(untrack(() => data.fights));
	let viewTotal = $state<number>(untrack(() => data.total));
	let viewPage = $state<number>(untrack(() => data.page));
	let viewTotalPages = $state<number>(untrack(() => data.totalPages));
	let selectedDungeon = $state<{ id: string; title: string } | null>(untrack(() => data.selectedDungeon));
	let dungeonAchievements = $state<string[]>(untrack(() => data.dungeonAchievements));
	let currentAchievement = $state(untrack(() => data.filters.achievement));
	const achievementHint = $derived(selectedDungeon
		? (dungeonAchievements.length ? '' : 'Ce donjon n’a pas de succès à filtrer.')
		: 'Sélectionne un donjon ci-dessus pour pouvoir filtrer par succès.');
	const selectedTitle = $derived(selectedDungeon?.title ?? '');
	let searchInput = $state(untrack(() => data.filters.q || data.selectedDungeon?.title || ''));
	let open = $state(false);
	let activeIndex = $state(-1);
	let suggestionsLoaded = $state(untrack(() => data.total === data.fights.length));
	let suggestions = $state<FightSuggestion[]>(untrack(() => data.total === data.fights.length ? suggestionsFromFights(data.fights) : []));
	let suggestionTotal = $state(untrack(() => data.total === data.fights.length ? data.total : 0));
	let loadingSuggestions = $state(false);
	let searchError = $state('');
	let navigating = $state(false);
	let liveLoading = $state(false);
	let liveSearchTimer: ReturnType<typeof setTimeout> | undefined;
	let searchController: AbortController | undefined;
	let urlSync: Promise<void> = Promise.resolve();
	let liveSearchSeq = 0;
	let navigationSeq = 0;
	let comboOptions = $derived(suggestions.map((fight) => ({
		id: fight.encounter_id, title: fight.title, level: fight.level, bosses: fight.boss_details
	})));

	$effect(() => {
		// Synchronise l'état local après une navigation serveur (filtres, tri, pagination, réinitialisation).
		viewFights = data.fights;
		viewTotal = data.total;
		viewPage = data.page;
		viewTotalPages = data.totalPages;
		selectedDungeon = data.selectedDungeon;
		dungeonAchievements = data.dungeonAchievements;
		currentAchievement = data.filters.achievement;
		searchInput = data.filters.q || data.selectedDungeon?.title || '';
		const suggestionsAreComplete = data.total === data.fights.length;
		suggestionsLoaded = suggestionsAreComplete;
		suggestions = suggestionsAreComplete ? suggestionsFromFights(data.fights) : [];
		suggestionTotal = suggestionsAreComplete ? data.total : 0;
		if (data.filters.q === '' && data.filters.members.length === 0 && !data.filters.donjon
			&& !data.filters.achievement && data.page === 1 && data.total === data.fights.length
			&& data.fights.length <= 20
			&& data.filters.tri.length === 1 && data.filters.tri[0] === 'recent') {
			localCatalog = data.fights;
			localCatalogAt = Date.now();
		}
		searchError = '';
		failedChanges = undefined;
		liveSearchSeq += 1;
		clearTimeout(liveSearchTimer);
		liveSearchTimer = undefined;
		searchController?.abort();
		searchController = undefined;
		liveLoading = false;
		loadingSuggestions = false;
	});

	onDestroy(() => {
		clearTimeout(liveSearchTimer);
		searchController?.abort();
	});

	let pageNumbers = $derived.by(() => {
		const total = viewTotalPages;
		const current = viewPage;
		if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);
		const pages = new Set([1, total, current - 1, current, current + 1]);
		if (current <= 3) [2, 3, 4].forEach((value) => pages.add(value));
		if (current >= total - 2) [total - 1, total - 2, total - 3].forEach((value) => pages.add(value));
		return [...pages].filter((value) => value >= 1 && value <= total).sort((a, b) => a - b);
	});

	function sortMembers(values: string[]) {
		return [...new Set(values.map((value) => value.trim()).filter((value) => value.length > 0 && value.length <= 80))]
			.sort((a, b) => a.localeCompare(b, 'fr'))
			.slice(0, 25);
	}

	function appendSortParams(params: URLSearchParams, values: readonly FightSort[]) {
		if (values.length === 1 && values[0] === 'recent') return;
		for (const value of values) params.append('tri', value);
	}

	function libraryUrl(changes: FilterChanges) {
		const params = new URLSearchParams();
		const q = changes.q ?? searchInput.trim();
		if (q) params.set('q', q);
		const members = sortMembers(changes.members ?? data.filters.members);
		for (const member of members) params.append('member', member);
		const donjon = changes.donjon ?? (selectedDungeon?.id ?? '');
		if (donjon) params.set('donjon', donjon);
		const achievement = changes.achievement ?? currentAchievement;
		if (achievement) params.set('achievement', achievement);
		appendSortParams(params, changes.tri ?? sorts);
		if (changes.page && changes.page > 1) params.set('page', String(changes.page));
		const search = params.toString();
		return new URL(page.url.pathname + (search ? '?' + search : ''), page.url.origin);
	}

	function apiUrlFor(changes: FilterChanges) {
		return '/api/combats/search' + libraryUrl(changes).search;
	}

	function searchCacheKey(changes: FilterChanges) {
		const url = new URL(apiUrlFor(changes), page.url.origin);
		const q = url.searchParams.get('q');
		if (q) url.searchParams.set('q', normalize(q));
		return url.pathname + url.search;
	}

	function localSearchResponse(changes: FilterChanges): LibrarySearchResponse | undefined {
		if (!localCatalog || Date.now() - localCatalogAt > 30_000) return undefined;
		const members = changes.members ?? data.filters.members;
		if (members.length) return undefined;
		if (changes.donjon ?? selectedDungeon?.id ?? '') return undefined;
		if (changes.achievement ?? currentAchievement) return undefined;
		const tri = changes.tri ?? sorts;
		if (!(tri.length === 0 || (tri.length === 1 && tri[0] === 'recent'))) return undefined;
		if (changes.page && changes.page > 1) return undefined;
		const q = (changes.q ?? searchInput.trim()).trim().slice(0, 120);
		const needle = normalize(q);
		const fights = needle
			? localCatalog.filter((fight) => normalize([fight.title, ...fight.bosses].join(' ')).includes(needle))
			: localCatalog;
		return {
			fights, total: fights.length, page: 1, totalPages: 1, limit: 20,
			suggestions: suggestionsFromFights(fights), suggestionTotal: fights.length,
			selectedDungeon: null, dungeonAchievements: [],
			filters: { q, members: [], donjon: '', achievement: '', tri: ['recent'] }
		};
	}

	function pageHref(number: number) {
		return libraryUrl({ page: number }).href;
	}

	async function navigateTo(changes: FilterChanges, replace = true) {
		await urlSync;
		const next = libraryUrl(changes);
		if (next.href === page.url.href) {
			pendingSorts = null;
			return;
		}
		const seq = ++navigationSeq;
		navigating = true;
		try {
			await goto(next, { replace, reset: false });
		} catch {
			// Navigation annulée par une nouvelle action.
		} finally {
			if (seq === navigationSeq) {
				navigating = false;
				pendingSorts = null;
			}
		}
	}

	function cancelPendingSearch() {
		liveSearchSeq += 1;
		clearTimeout(liveSearchTimer);
		liveSearchTimer = undefined;
		searchController?.abort();
		searchController = undefined;
		loadingSuggestions = false;
		liveLoading = false;
	}

	function applySearchResponse(payload: LibrarySearchResponse) {
		viewFights = payload.fights;
		viewTotal = payload.total;
		viewPage = payload.page;
		viewTotalPages = payload.totalPages;
		selectedDungeon = payload.selectedDungeon;
		dungeonAchievements = payload.dungeonAchievements;
		currentAchievement = payload.filters.achievement;
		suggestions = payload.suggestions;
		suggestionTotal = payload.suggestionTotal;
		suggestionsLoaded = true;
	}

	function liveSearch(changes: FilterChanges, options: { immediate?: boolean } = {}) {
		clearTimeout(liveSearchTimer);
		liveSearchTimer = undefined;
		const apiUrl = apiUrlFor(changes);
		const cacheKey = searchCacheKey(changes);
		const seq = ++liveSearchSeq;
		searchController?.abort();
		searchController = undefined;
		searchError = '';
		failedChanges = undefined;
		const local = localSearchResponse(changes);
		if (local) {
			searchCache.set(cacheKey, local);
			loadingSuggestions = false;
			liveLoading = false;
			applySearchResponse(local);
			return;
		}
		const cached = searchCache.get(cacheKey);
		if (cached) {
			loadingSuggestions = false;
			liveLoading = false;
			applySearchResponse(cached);
			return;
		}
		suggestionsLoaded = false;
		suggestions = [];
		suggestionTotal = 0;
		loadingSuggestions = true;
		liveLoading = true;
		const controller = new AbortController();
		searchController = controller;
		const run = async () => {
			try {
				const response = await fetch(apiUrl, { signal: controller.signal });
				if (!response.ok) throw new Error();
				const payload = await response.json() as LibrarySearchResponse;
				if (seq !== liveSearchSeq) return;
				searchCache.set(cacheKey, payload);
				applySearchResponse(payload);
			} catch {
				if (seq !== liveSearchSeq || controller.signal.aborted) return;
				suggestions = [];
				suggestionTotal = 0;
				suggestionsLoaded = false;
				searchError = 'La recherche n’a pas abouti. Vérifie ta connexion puis réessaie.';
				failedChanges = changes;
			} finally {
				if (seq === liveSearchSeq) {
					loadingSuggestions = false;
					liveLoading = false;
					searchController = undefined;
				}
			}
		};
		if (options.immediate) void run();
		else liveSearchTimer = setTimeout(() => void run(), 45);
	}

	function retrySearch() {
		if (!failedChanges) return;
		liveSearch(failedChanges, { immediate: true });
	}

	function replaceLibraryUrl(changes: FilterChanges) {
		const next = libraryUrl(changes);
		urlSync = urlSync.then(async () => {
			if (next.href === page.url.href) return;
			try {
				await replaceState(next, page.state);
			} catch {
				// L'URL sera resynchronisée à la prochaine navigation serveur.
			}
		});
		return urlSync;
	}

	function prefetchSuggestion(option: { id: string; title: string }) {
		const changes: FilterChanges = { q: option.title, donjon: option.id, achievement: '', page: undefined };
		const apiUrl = apiUrlFor(changes);
		const cacheKey = searchCacheKey(changes);
		if (searchCache.get(cacheKey) || prefetchedUrls.has(cacheKey)) return;
		if (prefetchedUrls.size > 120) prefetchedUrls.clear();
		prefetchedUrls.add(cacheKey);
		void fetch(apiUrl).then(async (response) => {
			if (!response.ok) return;
			const payload = await response.json() as LibrarySearchResponse;
			searchCache.set(cacheKey, payload);
		}).catch(() => {
			// Préchargement facultatif.
		}).finally(() => prefetchedUrls.delete(cacheKey));
	}

	function handleSearch(value: string) {
		const nextValue = value.slice(0, 120);
		const trimmed = nextValue.trim();
		const stillSelected = Boolean(selectedDungeon) && trimmed === selectedTitle;
		const draftDonjon = stillSelected && selectedDungeon ? selectedDungeon.id : '';
		const draftAchievement = stillSelected ? currentAchievement : '';
		searchInput = nextValue;
		open = true;
		activeIndex = -1;
		if (!stillSelected) {
			selectedDungeon = null;
			dungeonAchievements = [];
			currentAchievement = '';
		}
		const changes: FilterChanges = { q: trimmed, donjon: draftDonjon, achievement: draftAchievement, page: undefined };
		replaceLibraryUrl(changes);
		liveSearch(changes);
	}

	function selectSuggestion(title: string, encounterId: string) {
		searchInput = title;
		open = false;
		activeIndex = -1;
		selectedDungeon = { id: encounterId, title };
		dungeonAchievements = [];
		currentAchievement = '';
		const changes: FilterChanges = { q: title, donjon: encounterId, achievement: '', page: undefined };
		replaceLibraryUrl(changes);
		liveSearch(changes, { immediate: true });
	}

	function clearDungeon() {
		searchInput = '';
		open = false;
		activeIndex = -1;
		selectedDungeon = null;
		dungeonAchievements = [];
		currentAchievement = '';
		const changes: FilterChanges = { q: '', donjon: '', achievement: '', page: undefined };
		replaceLibraryUrl(changes);
		liveSearch(changes, { immediate: true });
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape') {
			open = false;
			activeIndex = -1;
		} else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			if (!comboOptions.length) return;
			event.preventDefault();
			open = true;
			const next = activeIndex + (event.key === 'ArrowDown' ? 1 : -1);
			activeIndex = Math.max(0, Math.min(comboOptions.length - 1, next));
			const option = comboOptions[activeIndex];
			if (option) prefetchSuggestion(option);
			document.getElementById('library-option-' + comboOptions[activeIndex].id)?.scrollIntoView({ block: 'nearest' });
		} else if (event.key === 'Enter' && open) {
			const entry = comboOptions[activeIndex] ?? (comboOptions.length === 1 ? comboOptions[0] : undefined);
			if (entry) {
				event.preventDefault();
				selectSuggestion(entry.title, entry.id);
			}
		}
	}

	function openSuggestions() {
		open = true;
		activeIndex = -1;
		if (!suggestionsLoaded && !loadingSuggestions) {
			const changes: FilterChanges = {
				q: searchInput.trim(), donjon: selectedDungeon?.id ?? '', achievement: currentAchievement,
				page: viewPage > 1 ? viewPage : undefined
			};
			liveSearch(changes, { immediate: true });
		}
	}

	function toggleMember(name: string) {
		cancelPendingSearch();
		open = false;
		const current = data.filters.members;
		const next = current.includes(name) ? current.filter((member) => member !== name) : [...current, name];
		void navigateTo({ members: next, page: undefined });
	}

	function clearMembers() {
		cancelPendingSearch();
		open = false;
		void navigateTo({ members: [], page: undefined });
	}

	function setAchievement(achievement: string) {
		cancelPendingSearch();
		currentAchievement = achievement;
		void navigateTo({ achievement, page: undefined });
	}

	function sortOptionsFor(index: number) {
		if (index === 0) return fightSortOptions;
		const usedByOthers = new Set(sorts.filter((_, position) => position !== index).map((value) => fightSortKey(value)));
		return fightSortOptions.filter((option) => !usedByOthers.has(option.key));
	}

	function sameSortList(left: readonly FightSort[], right: readonly FightSort[]) {
		return left.length === right.length && left.every((entry, index) => entry === right[index]);
	}

	function setSort(index: number, value: string) {
		if (!isFightSort(value)) return;
		const next = setFightSort(sorts, index, value);
		if (sameSortList(next, sorts)) return;
		cancelPendingSearch();
		pendingSorts = next;
		void navigateTo({ tri: next, page: undefined });
	}

	function addSort(value: string) {
		if (!isFightSort(value)) return;
		const next = addFightSort(sorts, value);
		if (sameSortList(next, sorts)) return;
		cancelPendingSearch();
		pendingSorts = next;
		void navigateTo({ tri: next, page: undefined });
	}

	async function removeSort(index: number) {
		cancelPendingSearch();
		const next = removeFightSort(sorts, index);
		pendingSorts = next;
		await navigateTo({ tri: next, page: undefined });
		await tick();
		const selects = document.querySelectorAll<HTMLSelectElement>('.filter-panel .filter-sort-label select, .filter-panel .filter-sort-extra select');
		selects[Math.min(index, selects.length - 1)]?.focus();
	}

	function resetFilters() {
		cancelPendingSearch();
		searchInput = '';
		open = false;
		activeIndex = -1;
		selectedDungeon = null;
		dungeonAchievements = [];
		currentAchievement = '';
		pendingSorts = ['recent'];
		void navigateTo({ q: '', members: [], donjon: '', achievement: '', tri: [], page: undefined });
	}

	function goToPage(number: number, event: MouseEvent) {
		if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
		event.preventDefault();
		cancelPendingSearch();
		void navigateTo({ page: number }, false);
	}
</script>
<Seo title="Combats — Dofight" description="Recherche et filtre les combats DOFUS publiés par la communauté : donjon, classe, succès, durée et niveau." />
<h1 class="sr-only">Combats</h1>
<div class="filter-panel">
	{#if selectedDungeon}
		<div class="selected-dungeon">
			<span class="label-text">Donjon sélectionné</span>
			<strong>{selectedDungeon.title}</strong>
			<button type="button" class="filter-chip" onclick={clearDungeon}>Retirer</button>
		</div>
	{/if}
	<SearchCombobox inputId="library-search" listId="library-suggestions" optionPrefix="library-option"
		label="Recherche" wrapperClass="filter-search" ariaLabel="Combats proposés" placeholder="Nom du donjon ou du boss" maxlength={120}
		value={searchInput} options={comboOptions} total={suggestionTotal} loading={loadingSuggestions}
		{open} {activeIndex} emptyText="Aucun combat ne correspond à ta recherche."
		onsearch={handleSearch} onselect={(option) => selectSuggestion(option.title, option.id)}
		onoptionhover={(index) => { const option = comboOptions[index]; if (option) prefetchSuggestion(option); }}
		onfocus={openSuggestions} onblur={() => { open = false; activeIndex = -1; }} onkeydown={handleKeydown} />
	<label>Succès
		{#if selectedDungeon && dungeonAchievements.length}
			<select value={currentAchievement} onchange={(event) => setAchievement(event.currentTarget.value)}>
				<option value="">Tous les succès</option>
				{#each dungeonAchievements as name}<option value={name}>{name}</option>{/each}
			</select>
		{:else}
			<select value="" disabled aria-describedby={achievementHint ? 'achievement-help' : undefined}><option value="">{selectedDungeon ? 'Aucun succès disponible' : 'Choisis d’abord un donjon'}</option></select>
		{/if}
	</label>
	<label class="filter-sort-label">Trier par
		<select value={sorts[0]} onchange={(event) => setSort(0, event.currentTarget.value)}>
			{#each sortOptionsFor(0) as option}<option value={option.value}>{option.label}</option>{/each}
		</select>
	</label>
	{#each sorts.slice(1) as value, offset (value)}
		{@const index = offset + 1}
		<div class="filter-sort-extra">
			<label>Puis par
				<select value={value} aria-label={'Tri n° ' + (index + 1) + ' (Puis par)'} onchange={(event) => setSort(index, event.currentTarget.value)}>
					{#each sortOptionsFor(index) as option}<option value={option.value}>{option.label}</option>{/each}
				</select>
			</label>
			<button type="button" class="secondary filter-sort-remove" aria-label={'Retirer le tri : ' + fightSortLabel(value)} onclick={() => removeSort(index)}>Retirer</button>
		</div>
	{/each}
	{#if addableSorts.length > 0}
		<label class="filter-sort-add">Ajouter un tri
			<select value="" onchange={(event) => { const select = event.currentTarget; const value = select.value; select.value = ''; addSort(value); }}>
				<option value="">Choisir…</option>
				{#each addableSorts as option}<option value={option.value}>{option.label}</option>{/each}
			</select>
		</label>
	{/if}
	{#if achievementHint}<p class="field-hint filter-help" id="achievement-help">{achievementHint}</p>{/if}
	<div class="filter-classes" role="group" aria-label="Classes" aria-describedby="classes-help">
		<span class="label-text">Classes{data.filters.members.length > 0 ? ` (${data.filters.members.length} sélectionnée${data.filters.members.length > 1 ? 's' : ''})` : ''}</span>
		<p class="field-hint" id="classes-help">Toutes les classes choisies doivent être présentes dans le combat.</p>
		<div class="filter-chips">
			<button type="button" class="filter-chip" class:current={data.filters.members.length === 0} aria-pressed={data.filters.members.length === 0} onclick={clearMembers}>Toutes</button>
			{#each data.classes as option}
				{@const active = data.filters.members.includes(option.name)}
				<button type="button" class="filter-chip" class:current={active} aria-pressed={active} onclick={() => toggleMember(option.name)}>
					{#if option.image}<img src={option.image} alt="" width="20" height="20" loading="lazy" use:hideOnError />{/if}{option.name}
				</button>
			{/each}
		</div>
	</div>
	<button class="secondary" onclick={resetFilters}>Réinitialiser</button>
</div>
{#if searchError}
	<p class="notice search-error" role="status">{searchError} <button type="button" class="secondary" onclick={retrySearch}>Réessayer</button></p>
{/if}
<p class="result-count" aria-live="polite">{viewTotal} combat{viewTotal === 1 ? '' : 's'}{#if viewTotalPages > 1} · Page {viewPage} sur {viewTotalPages}{/if}</p>
<div class="fight-list" aria-busy={navigating || liveLoading}>
	{#each viewFights as fight (fight.id)}
		<FightRow {fight} />
	{:else}<div class="empty">Aucun combat trouvé. Essaie une autre recherche ou réinitialise les filtres.</div>{/each}
</div>
{#if viewTotalPages > 1}
	<nav class="pagination" aria-label="Pagination des combats">
		{#if viewPage > 1}
			<a class="pagination-link" href={pageHref(viewPage - 1)} onclick={(event) => goToPage(viewPage - 1, event)} aria-label="Page précédente">← Précédent</a>
		{:else}
			<span class="pagination-link disabled" aria-disabled="true">← Précédent</span>
		{/if}
		{#each pageNumbers as number, index}
			{#if index > 0 && number - pageNumbers[index - 1] > 1}<span class="pagination-gap" aria-hidden="true">…</span>{/if}
			{#if number === viewPage}
				<span class="pagination-link current" aria-current="page">{number}</span>
			{:else}
				<a class="pagination-link" href={pageHref(number)} onclick={(event) => goToPage(number, event)} aria-label={'Page ' + number}>{number}</a>
			{/if}
		{/each}
		{#if viewPage < viewTotalPages}
			<a class="pagination-link" href={pageHref(viewPage + 1)} onclick={(event) => goToPage(viewPage + 1, event)} aria-label="Page suivante">Suivant →</a>
		{:else}
			<span class="pagination-link disabled" aria-disabled="true">Suivant →</span>
		{/if}
	</nav>
{/if}
