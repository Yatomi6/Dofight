<script lang="ts">
	import FightRow from '#lib/components/FightRow.svelte';
	import LibraryFiltersPanel from '#lib/components/LibraryFiltersPanel.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { addFightSort, fightSortKey, fightSortOptions, isFightSort, normalize, removeFightSort, setFightSort, type CompositionMode, type Fight, type FightSuggestion, type FightSort } from '#lib/catalogue.js';
	import { debounce } from '#lib/debounce.js';
	import { boundInput, boundRules, buildLibraryUrl, librarySearchCacheKey, parseBoundInput, sortAchievements, suggestionsFromFights, type BoundField, type FilterChanges, type LibraryFormState, type LibrarySearchResponse } from '#lib/libraryFilters.js';
	import { createSearchCache } from '#lib/searchCache.js';
	import { goto, replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import { onDestroy, tick, untrack } from 'svelte';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();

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
	let dungeonAchievementImages = $state<Record<string, string>>(untrack(() => data.dungeonAchievementImages));
	let currentAchievements = $state<string[]>(untrack(() => data.filters.achievements));
	let authorInput = $state(untrack(() => data.filters.author));
	let versionFilter = $state(untrack(() => data.filters.version));
	let compositionMode = $state<CompositionMode>(untrack(() => data.filters.composition));
	let turnsMinInput = $state(untrack(() => boundInput(data.filters.turnsMin)));
	let turnsMaxInput = $state(untrack(() => boundInput(data.filters.turnsMax)));
	let durationMinInput = $state(untrack(() => boundInput(data.filters.durationMin)));
	let durationMaxInput = $state(untrack(() => boundInput(data.filters.durationMax)));
	let levelMinInput = $state(untrack(() => boundInput(data.filters.levelMin)));
	let levelMaxInput = $state(untrack(() => boundInput(data.filters.levelMax)));
	const achievementHint = $derived(selectedDungeon ? (dungeonAchievements.length ? 'Coche un ou plusieurs succès : tous les succès cochés doivent être présents.' : 'Ce donjon n’a pas de succès à filtrer.') : 'Sélectionne un donjon ci-dessus pour pouvoir cocher des succès.');
	const selectedTitle = $derived(selectedDungeon?.title ?? '');
	let searchInput = $state(untrack(() => data.filters.q || data.selectedDungeon?.title || ''));
	let open = $state(false);
	let activeIndex = $state(-1);
	let suggestionsLoaded = $state(untrack(() => data.total === data.fights.length));
	let suggestions = $state<FightSuggestion[]>(untrack(() => (data.total === data.fights.length ? suggestionsFromFights(data.fights) : [])));
	let suggestionTotal = $state(untrack(() => (data.total === data.fights.length ? data.total : 0)));
	let loadingSuggestions = $state(false);
	let searchError = $state('');
	let navigating = $state(false);
	let liveLoading = $state(false);
	let loadingMore = $state(false);
	let loadMoreError = $state('');
	const liveSearchDebounced = debounce((run: () => Promise<void>) => {
		void run();
	}, 45);
	let searchController: AbortController | undefined;
	let loadMoreController: AbortController | undefined;
	let urlSync: Promise<void> = Promise.resolve();
	let liveSearchSeq = 0;
	let loadMoreSeq = 0;
	let navigationSeq = 0;
	let comboOptions = $derived(
		suggestions.map((fight) => ({
			id: fight.encounter_id,
			title: fight.title,
			level: fight.level,
			bosses: fight.boss_details
		}))
	);
	let currentQuery = $derived.by(() => libraryUrl(baseChanges()).search.replace(/^\?/, ''));
	let preferredSavedFilterId = $state('');
	let activeSavedFilter = $derived.by(() => {
		const matched = data.savedFilters.filter((saved) => saved.query === currentQuery);
		return matched.find((saved) => saved.id === preferredSavedFilterId) ?? matched[0] ?? null;
	});
	let currentLibraryAction = $derived.by(() => {
		const search = libraryUrl({ ...baseChanges(), page: viewPage > 1 ? viewPage : undefined }).search;
		return '/combats' + search;
	});
	let failedFilterName = $derived(form && 'name' in form && typeof form.name === 'string' ? form.name : '');

	function inputFor(field: BoundField) {
		switch (field) {
			case 'turnsMin':
				return turnsMinInput;
			case 'turnsMax':
				return turnsMaxInput;
			case 'durationMin':
				return durationMinInput;
			case 'durationMax':
				return durationMaxInput;
			case 'levelMin':
				return levelMinInput;
			case 'levelMax':
				return levelMaxInput;
		}
	}

	function setInputFor(field: BoundField, value: string) {
		switch (field) {
			case 'turnsMin':
				turnsMinInput = value;
				break;
			case 'turnsMax':
				turnsMaxInput = value;
				break;
			case 'durationMin':
				durationMinInput = value;
				break;
			case 'durationMax':
				durationMaxInput = value;
				break;
			case 'levelMin':
				levelMinInput = value;
				break;
			case 'levelMax':
				levelMaxInput = value;
				break;
		}
	}

	function cancelLoadMore() {
		loadMoreSeq += 1;
		loadMoreController?.abort();
		loadMoreController = undefined;
		loadingMore = false;
		loadMoreError = '';
	}

	$effect(() => {
		// Synchronise l'état local après une navigation serveur (filtres, tri, page, réinitialisation).
		viewFights = data.fights;
		viewTotal = data.total;
		viewPage = data.page;
		viewTotalPages = data.totalPages;
		selectedDungeon = data.selectedDungeon;
		dungeonAchievements = data.dungeonAchievements;
		dungeonAchievementImages = data.dungeonAchievementImages;
		currentAchievements = data.filters.achievements;
		authorInput = data.filters.author;
		versionFilter = data.filters.version;
		compositionMode = data.filters.composition;
		turnsMinInput = boundInput(data.filters.turnsMin);
		turnsMaxInput = boundInput(data.filters.turnsMax);
		durationMinInput = boundInput(data.filters.durationMin);
		durationMaxInput = boundInput(data.filters.durationMax);
		levelMinInput = boundInput(data.filters.levelMin);
		levelMaxInput = boundInput(data.filters.levelMax);
		searchInput = data.filters.q || data.selectedDungeon?.title || '';
		const suggestionsAreComplete = data.total === data.fights.length;
		suggestionsLoaded = suggestionsAreComplete;
		suggestions = suggestionsAreComplete ? suggestionsFromFights(data.fights) : [];
		suggestionTotal = suggestionsAreComplete ? data.total : 0;
		const noBounds = data.filters.turnsMin === null && data.filters.turnsMax === null && data.filters.durationMin === null && data.filters.durationMax === null && data.filters.levelMin === null && data.filters.levelMax === null;
		if (data.filters.q === '' && data.filters.members.length === 0 && !data.filters.donjon && data.filters.achievements.length === 0 && !data.filters.author && !data.filters.version && noBounds && data.page === 1 && data.total === data.fights.length && data.fights.length <= 20 && data.filters.tri.length === 1 && data.filters.tri[0] === 'recent') {
			localCatalog = data.fights;
			localCatalogAt = Date.now();
		}
		searchError = '';
		failedChanges = undefined;
		liveSearchSeq += 1;
		liveSearchDebounced.cancel();
		searchController?.abort();
		searchController = undefined;
		liveLoading = false;
		loadingSuggestions = false;
		cancelLoadMore();
	});

	onDestroy(() => {
		liveSearchDebounced.cancel();
		searchController?.abort();
		loadMoreController?.abort();
	});

	function formState(): LibraryFormState {
		const donjon = selectedDungeon?.id ?? '';
		return {
			q: searchInput.trim(),
			donjon,
			members: data.filters.members,
			achievements: donjon ? currentAchievements : [],
			author: authorInput.trim(),
			version: versionFilter,
			composition: compositionMode,
			bounds: {
				turnsMin: turnsMinInput,
				turnsMax: turnsMaxInput,
				durationMin: durationMinInput,
				durationMax: durationMaxInput,
				levelMin: levelMinInput,
				levelMax: levelMaxInput
			},
			sorts
		};
	}

	function libraryUrl(changes: FilterChanges) {
		return buildLibraryUrl(page.url, formState(), changes);
	}

	function apiUrlFor(changes: FilterChanges) {
		return '/api/combats/search' + libraryUrl(changes).search;
	}

	function searchCacheKey(changes: FilterChanges) {
		return librarySearchCacheKey(apiUrlFor(changes));
	}

	function baseChanges(): FilterChanges {
		const donjon = selectedDungeon?.id ?? '';
		return {
			q: searchInput.trim().slice(0, 120),
			members: data.filters.members,
			donjon,
			achievements: donjon ? [...currentAchievements] : [],
			author: authorInput.trim().slice(0, 80),
			version: versionFilter,
			composition: compositionMode,
			turnsMin: parseBoundInput(turnsMinInput, 'turnsMin'),
			turnsMax: parseBoundInput(turnsMaxInput, 'turnsMax'),
			durationMin: parseBoundInput(durationMinInput, 'durationMin'),
			durationMax: parseBoundInput(durationMaxInput, 'durationMax'),
			levelMin: parseBoundInput(levelMinInput, 'levelMin'),
			levelMax: parseBoundInput(levelMaxInput, 'levelMax'),
			tri: [...sorts]
		};
	}

	function localSearchResponse(changes: FilterChanges): LibrarySearchResponse | undefined {
		if (!localCatalog || Date.now() - localCatalogAt > 30_000) return undefined;
		const members = changes.members ?? data.filters.members;
		if (members.length) return undefined;
		if (changes.donjon ?? selectedDungeon?.id ?? '') return undefined;
		if ((changes.achievements ?? currentAchievements).length) return undefined;
		if ((changes.author ?? authorInput.trim()).trim()) return undefined;
		if ((changes.version ?? versionFilter).trim()) return undefined;
		if ((changes.composition ?? compositionMode) === 'exacte') return undefined;
		for (const field of Object.keys(boundRules) as BoundField[]) {
			const value = changes[field] !== undefined ? changes[field] : parseBoundInput(inputFor(field), field);
			if (value !== null && value !== undefined) return undefined;
		}
		const tri = changes.tri ?? sorts;
		if (!(tri.length === 0 || (tri.length === 1 && tri[0] === 'recent'))) return undefined;
		if (changes.page && changes.page > 1) return undefined;
		const q = (changes.q ?? searchInput.trim()).trim().slice(0, 120);
		const needle = normalize(q);
		const fights = needle ? localCatalog.filter((fight) => normalize([fight.title, ...fight.bosses].join(' ')).includes(needle)) : localCatalog;
		return {
			fights,
			total: fights.length,
			page: 1,
			totalPages: 1,
			limit: 20,
			suggestions: suggestionsFromFights(fights),
			suggestionTotal: fights.length,
			selectedDungeon: null,
			dungeonAchievements: [],
			dungeonAchievementImages: {},
			filters: {
				q,
				members: [],
				donjon: '',
				achievements: [],
				author: '',
				version: '',
				composition: 'partielle',
				turnsMin: null,
				turnsMax: null,
				durationMin: null,
				durationMax: null,
				levelMin: null,
				levelMax: null,
				tri: ['recent']
			}
		};
	}

	function currentHref() {
		return typeof window === 'undefined' ? page.url.href : window.location.href;
	}

	async function navigateTo(changes: FilterChanges, replace = true) {
		await urlSync;
		const next = libraryUrl(changes);
		if (next.href === currentHref()) {
			pendingSorts = null;
			return;
		}
		const seq = ++navigationSeq;
		navigating = true;
		try {
			// refreshAll garantit un rechargement serveur même après un replaceState (URL interne SvelteKit non mise à jour).
			await goto(next, { replace, reset: false, refreshAll: true });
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
		liveSearchDebounced.cancel();
		searchController?.abort();
		searchController = undefined;
		loadingSuggestions = false;
		liveLoading = false;
		cancelLoadMore();
	}

	function applySearchResponse(payload: LibrarySearchResponse) {
		viewFights = payload.fights;
		viewTotal = payload.total;
		viewPage = payload.page;
		viewTotalPages = payload.totalPages;
		selectedDungeon = payload.selectedDungeon;
		dungeonAchievements = payload.dungeonAchievements;
		dungeonAchievementImages = payload.dungeonAchievementImages ?? {};
		currentAchievements = payload.filters.achievements;
		authorInput = payload.filters.author;
		versionFilter = payload.filters.version;
		compositionMode = payload.filters.composition;
		turnsMinInput = boundInput(payload.filters.turnsMin);
		turnsMaxInput = boundInput(payload.filters.turnsMax);
		durationMinInput = boundInput(payload.filters.durationMin);
		durationMaxInput = boundInput(payload.filters.durationMax);
		levelMinInput = boundInput(payload.filters.levelMin);
		levelMaxInput = boundInput(payload.filters.levelMax);
		suggestions = payload.suggestions;
		suggestionTotal = payload.suggestionTotal;
		suggestionsLoaded = true;
		void replaceLibraryUrl({
			q: payload.filters.q,
			members: payload.filters.members,
			donjon: payload.filters.donjon,
			achievements: payload.filters.achievements,
			author: payload.filters.author,
			version: payload.filters.version,
			composition: payload.filters.composition,
			turnsMin: payload.filters.turnsMin,
			turnsMax: payload.filters.turnsMax,
			durationMin: payload.filters.durationMin,
			durationMax: payload.filters.durationMax,
			levelMin: payload.filters.levelMin,
			levelMax: payload.filters.levelMax,
			tri: payload.filters.tri,
			page: payload.page > 1 ? payload.page : undefined
		});
	}

	function liveSearch(changes: FilterChanges, options: { immediate?: boolean } = {}) {
		liveSearchDebounced.cancel();
		cancelLoadMore();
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
				const payload = (await response.json()) as LibrarySearchResponse;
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
		else liveSearchDebounced(run);
	}

	async function loadMore() {
		if (loadingMore || viewPage >= viewTotalPages) return;
		loadMoreError = '';
		const changes: FilterChanges = { ...baseChanges(), page: viewPage + 1 };
		const apiUrl = apiUrlFor(changes);
		const cacheKey = searchCacheKey(changes);
		const seq = ++loadMoreSeq;
		loadMoreController?.abort();
		const apply = (payload: LibrarySearchResponse) => {
			const known = new Set(viewFights.map((fight) => fight.id));
			viewFights = [...viewFights, ...payload.fights.filter((fight) => !known.has(fight.id))];
			viewTotal = payload.total;
			viewPage = payload.page;
			viewTotalPages = payload.totalPages;
			selectedDungeon = payload.selectedDungeon;
			dungeonAchievements = payload.dungeonAchievements;
			dungeonAchievementImages = payload.dungeonAchievementImages ?? {};
			currentAchievements = payload.filters.achievements;
			suggestions = payload.suggestions;
			suggestionTotal = payload.suggestionTotal;
			suggestionsLoaded = true;
			void replaceLibraryUrl({ ...baseChanges(), page: payload.page > 1 ? payload.page : undefined });
		};
		const cached = searchCache.get(cacheKey);
		if (cached) {
			apply(cached);
			return;
		}
		loadingMore = true;
		const controller = new AbortController();
		loadMoreController = controller;
		try {
			const response = await fetch(apiUrl, { signal: controller.signal });
			if (!response.ok) throw new Error();
			const payload = (await response.json()) as LibrarySearchResponse;
			if (seq !== loadMoreSeq) return;
			searchCache.set(cacheKey, payload);
			apply(payload);
		} catch {
			if (seq !== loadMoreSeq || controller.signal.aborted) return;
			loadMoreError = 'Impossible de charger la suite des combats. Réessaie.';
		} finally {
			if (seq === loadMoreSeq) {
				loadingMore = false;
				loadMoreController = undefined;
			}
		}
	}

	function applyFilterChanges(overrides: FilterChanges) {
		const changes: FilterChanges = { ...baseChanges(), ...overrides };
		if (!('page' in overrides)) delete changes.page;
		replaceLibraryUrl(changes);
		liveSearch(changes);
	}

	function retrySearch() {
		if (!failedChanges) return;
		liveSearch(failedChanges, { immediate: true });
	}

	function replaceLibraryUrl(changes: FilterChanges) {
		const next = libraryUrl(changes);
		urlSync = urlSync.then(async () => {
			if (next.href === currentHref()) return;
			try {
				await replaceState(next, page.state);
			} catch {
				// L'URL sera resynchronisée à la prochaine navigation serveur.
			}
		});
		return urlSync;
	}

	function prefetchSuggestion(option: { id: string; title: string }) {
		const changes = { ...baseChanges(), q: option.title, donjon: option.id, achievements: [], page: undefined };
		const apiUrl = apiUrlFor(changes);
		const cacheKey = searchCacheKey(changes);
		if (searchCache.get(cacheKey) || prefetchedUrls.has(cacheKey)) return;
		if (prefetchedUrls.size > 120) prefetchedUrls.clear();
		prefetchedUrls.add(cacheKey);
		void fetch(apiUrl)
			.then(async (response) => {
				if (!response.ok) return;
				const payload = (await response.json()) as LibrarySearchResponse;
				searchCache.set(cacheKey, payload);
			})
			.catch(() => {
				// Préchargement facultatif.
			})
			.finally(() => prefetchedUrls.delete(cacheKey));
	}

	function handleSearch(value: string) {
		const nextValue = value.slice(0, 120);
		const trimmed = nextValue.trim();
		const stillSelected = Boolean(selectedDungeon) && trimmed === selectedTitle;
		const draftDonjon = stillSelected && selectedDungeon ? selectedDungeon.id : '';
		const draftAchievements = stillSelected ? [...currentAchievements] : [];
		searchInput = nextValue;
		open = true;
		activeIndex = -1;
		if (!stillSelected) {
			selectedDungeon = null;
			dungeonAchievements = [];
			dungeonAchievementImages = {};
			currentAchievements = [];
		}
		const changes: FilterChanges = {
			...baseChanges(),
			q: trimmed,
			donjon: draftDonjon,
			achievements: draftAchievements,
			page: undefined
		};
		replaceLibraryUrl(changes);
		liveSearch(changes);
	}

	function selectSuggestion(title: string, encounterId: string) {
		searchInput = title;
		open = false;
		activeIndex = -1;
		selectedDungeon = { id: encounterId, title };
		dungeonAchievements = [];
		dungeonAchievementImages = {};
		currentAchievements = [];
		const changes: FilterChanges = {
			...baseChanges(),
			q: title,
			donjon: encounterId,
			achievements: [],
			page: undefined
		};
		replaceLibraryUrl(changes);
		liveSearch(changes, { immediate: true });
	}

	function clearDungeon() {
		searchInput = '';
		open = false;
		activeIndex = -1;
		selectedDungeon = null;
		dungeonAchievements = [];
		dungeonAchievementImages = {};
		currentAchievements = [];
		const changes: FilterChanges = { ...baseChanges(), q: '', donjon: '', achievements: [], page: undefined };
		replaceLibraryUrl(changes);
		liveSearch(changes, { immediate: true });
	}

	function handleAuthorInput(value: string) {
		authorInput = value.slice(0, 80);
		applyFilterChanges({ author: authorInput.trim() });
	}

	function handleBoundInput(field: BoundField, value: string) {
		setInputFor(field, value);
		applyFilterChanges({ [field]: parseBoundInput(value, field) } as FilterChanges);
	}

	function setComposition(value: string) {
		if (value !== 'partielle' && value !== 'exacte') return;
		if (!data.filters.members.length) return;
		compositionMode = value;
		applyFilterChanges({ composition: value });
	}

	function setVersion(value: string) {
		if (value !== '' && !data.gameVersions.includes(value)) return;
		versionFilter = value;
		applyFilterChanges({ version: value });
	}

	function toggleAchievement(name: string) {
		if (!selectedDungeon) return;
		open = false;
		const next = currentAchievements.includes(name) ? currentAchievements.filter((value) => value !== name) : sortAchievements([...currentAchievements, name]);
		currentAchievements = next;
		applyFilterChanges({ achievements: next });
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape') {
			event.preventDefault();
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
				...baseChanges(),
				q: searchInput.trim(),
				donjon: selectedDungeon?.id ?? '',
				achievements: currentAchievements,
				page: undefined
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

	async function applySavedFilter(value: string) {
		const saved = data.savedFilters.find((entry) => entry.id === value);
		if (!saved) return;
		preferredSavedFilterId = saved.id;
		cancelPendingSearch();
		open = false;
		activeIndex = -1;
		const next = new URL('/combats' + (saved.query ? '?' + saved.query : ''), page.url.origin);
		if (next.href === currentHref()) return;
		const seq = ++navigationSeq;
		navigating = true;
		try {
			await goto(next, { reset: false, refreshAll: true });
		} catch {
			if (seq === navigationSeq) preferredSavedFilterId = '';
		} finally {
			if (seq === navigationSeq) navigating = false;
		}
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
		const selects = document.querySelectorAll<HTMLSelectElement>('.library-filter-panel .filter-sort-label select, .library-filter-panel .filter-sort-extra select');
		const target = selects[Math.min(index, selects.length - 1)];
		const menu = document.querySelector<HTMLDetailsElement>('.library-filter-panel .filter-sort-add');
		if (target?.closest('.filter-sort-menu') && menu) menu.open = true;
		target?.focus();
	}

	function resetFilters() {
		cancelPendingSearch();
		searchInput = '';
		open = false;
		activeIndex = -1;
		selectedDungeon = null;
		dungeonAchievements = [];
		dungeonAchievementImages = {};
		currentAchievements = [];
		authorInput = '';
		versionFilter = '';
		compositionMode = 'partielle';
		turnsMinInput = '';
		turnsMaxInput = '';
		durationMinInput = '';
		durationMaxInput = '';
		levelMinInput = '';
		levelMaxInput = '';
		pendingSorts = ['recent'];
		void navigateTo({
			q: '',
			members: [],
			donjon: '',
			achievements: [],
			author: '',
			version: '',
			composition: 'partielle',
			turnsMin: null,
			turnsMax: null,
			durationMin: null,
			durationMax: null,
			levelMin: null,
			levelMax: null,
			tri: [],
			page: undefined
		});
	}
</script>

<svelte:window
	onclick={(event) => {
		if (event.target instanceof Element && !event.target.closest('.filter-sort-add'))
			document.querySelectorAll<HTMLDetailsElement>('.filter-sort-add[open]').forEach((details) => {
				details.open = false;
			});
	}}
/>
<Seo title="Combats — Dofight" description="Recherche et filtre les combats DOFUS publiés par la communauté : donjon, classe, succès, auteur, tours, durée et niveau." />
<h1 class="sr-only">Combats</h1>
{#if form?.message}<p class="notice" role="status">{form.message}</p>{/if}
<div class="library-main">
	<LibraryFiltersPanel
		{searchInput}
		{comboOptions}
		{suggestionTotal}
		{loadingSuggestions}
		bind:open
		bind:activeIndex
		{selectedDungeon}
		{dungeonAchievements}
		{dungeonAchievementImages}
		{currentAchievements}
		{achievementHint}
		{authorInput}
		{compositionMode}
		{versionFilter}
		{sorts}
		{addableSorts}
		{activeSavedFilter}
		{currentQuery}
		{currentLibraryAction}
		{failedFilterName}
		{turnsMinInput}
		{turnsMaxInput}
		{durationMinInput}
		{durationMaxInput}
		{levelMinInput}
		{levelMaxInput}
		{handleSearch}
		{selectSuggestion}
		{prefetchSuggestion}
		{clearDungeon}
		{openSuggestions}
		{handleKeydown}
		{handleAuthorInput}
		{toggleAchievement}
		{setComposition}
		{setVersion}
		{sortOptionsFor}
		{setSort}
		{addSort}
		{removeSort}
		{applySavedFilter}
		{resetFilters}
		{handleBoundInput}
		{clearMembers}
		{toggleMember}
		{data}
	/>
	{#if searchError}
		<p class="notice search-error" role="status">
			{searchError} <button type="button" class="secondary" onclick={retrySearch}>Réessayer</button>
		</p>
	{/if}
	<p class="result-count" aria-live="polite">
		{viewTotal} combat{viewTotal === 1 ? '' : 's'}
		{#if viewFights.length < viewTotal}&#32;·&#32;{viewFights.length} affichés{/if}
	</p>
	<div class="fight-list" aria-busy={navigating || liveLoading || loadingMore}>
		{#each viewFights as fight (fight.id)}
			<FightRow {fight} />
		{:else}<div class="empty">Aucun combat trouvé. Essaie une autre recherche ou réinitialise les filtres.</div>{/each}
	</div>
	{#if viewPage < viewTotalPages}
		<div class="load-more">
			<button type="button" class="secondary load-more-button" onclick={loadMore} disabled={loadingMore}>
				{loadingMore ? 'Chargement…' : 'Charger plus de combats'}
			</button>
			{#if loadMoreError}
				<p class="notice search-error" role="status">
					{loadMoreError} <button type="button" class="secondary" onclick={loadMore}>Réessayer</button>
				</p>
			{/if}
		</div>
	{/if}
</div>
