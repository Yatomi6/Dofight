<script lang="ts">
	import FightRow from '#lib/components/FightRow.svelte';
	import SearchCombobox from '#lib/components/SearchCombobox.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { hideOnError } from '#lib/actions.js';
	import { addFightSort, fightSortKey, fightSortLabel, fightSortOptions, isFightSort, normalize, removeFightSort, setFightSort, type CompositionMode, type Fight, type FightSuggestion, type FightSort } from '#lib/catalogue.js';
	import { SAVED_FILTER_LIMIT, SAVED_FILTER_NAME_MAX } from '#lib/savedFilters.js';
	import { createSearchCache } from '#lib/searchCache.js';
	import { goto, replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import { onDestroy, tick, untrack } from 'svelte';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();

	type FilterChanges = {
		q?: string;
		members?: string[];
		donjon?: string;
		achievements?: string[];
		author?: string;
		version?: string;
		composition?: CompositionMode;
		turnsMin?: number | null;
		turnsMax?: number | null;
		durationMin?: number | null;
		durationMax?: number | null;
		levelMin?: number | null;
		levelMax?: number | null;
		tri?: FightSort[];
		page?: number;
	};
	type LibraryFiltersState = {
		q: string;
		members: string[];
		donjon: string;
		achievements: string[];
		author: string;
		version: string;
		composition: CompositionMode;
		turnsMin: number | null;
		turnsMax: number | null;
		durationMin: number | null;
		durationMax: number | null;
		levelMin: number | null;
		levelMax: number | null;
		tri: FightSort[];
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
		filters: LibraryFiltersState;
	};

	const boundRules = {
		turnsMin: { min: 1, max: 1000 },
		turnsMax: { min: 1, max: 1000 },
		durationMin: { min: 0, max: 1440 },
		durationMax: { min: 0, max: 1440 },
		levelMin: { min: 1, max: 200 },
		levelMax: { min: 1, max: 200 }
	} as const;
	type BoundField = keyof typeof boundRules;
	const boundInput = (value: number | null) => (value === null ? '' : String(value));
	function parseBoundInput(value: string, field: BoundField): number | null {
		const trimmed = value.trim();
		if (!/^\d+$/.test(trimmed)) return null;
		const number = Number(trimmed);
		const { min, max } = boundRules[field];
		return Number.isInteger(number) && number >= min && number <= max ? number : null;
	}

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
	const achievementHint = $derived(selectedDungeon
		? (dungeonAchievements.length ? 'Coche un ou plusieurs succès : tous les succès cochés doivent être présents.' : 'Ce donjon n’a pas de succès à filtrer.')
		: 'Sélectionne un donjon ci-dessus pour pouvoir cocher des succès.');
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
	let loadingMore = $state(false);
	let loadMoreError = $state('');
	let liveSearchTimer: ReturnType<typeof setTimeout> | undefined;
	let searchController: AbortController | undefined;
	let loadMoreController: AbortController | undefined;
	let urlSync: Promise<void> = Promise.resolve();
	let liveSearchSeq = 0;
	let loadMoreSeq = 0;
	let navigationSeq = 0;
	let comboOptions = $derived(suggestions.map((fight) => ({
		id: fight.encounter_id, title: fight.title, level: fight.level, bosses: fight.boss_details
	})));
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
			case 'turnsMin': return turnsMinInput;
			case 'turnsMax': return turnsMaxInput;
			case 'durationMin': return durationMinInput;
			case 'durationMax': return durationMaxInput;
			case 'levelMin': return levelMinInput;
			case 'levelMax': return levelMaxInput;
		}
	}

	function setInputFor(field: BoundField, value: string) {
		switch (field) {
			case 'turnsMin': turnsMinInput = value; break;
			case 'turnsMax': turnsMaxInput = value; break;
			case 'durationMin': durationMinInput = value; break;
			case 'durationMax': durationMaxInput = value; break;
			case 'levelMin': levelMinInput = value; break;
			case 'levelMax': levelMaxInput = value; break;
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
		const noBounds = data.filters.turnsMin === null && data.filters.turnsMax === null
			&& data.filters.durationMin === null && data.filters.durationMax === null
			&& data.filters.levelMin === null && data.filters.levelMax === null;
		if (data.filters.q === '' && data.filters.members.length === 0 && !data.filters.donjon
			&& data.filters.achievements.length === 0 && !data.filters.author && !data.filters.version && noBounds
			&& data.page === 1 && data.total === data.fights.length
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
		cancelLoadMore();
	});

	onDestroy(() => {
		clearTimeout(liveSearchTimer);
		searchController?.abort();
		loadMoreController?.abort();
	});

	function sortMembers(values: string[]) {
		return [...new Set(values.map((value) => value.trim()).filter((value) => value.length > 0 && value.length <= 80))]
			.sort((a, b) => a.localeCompare(b, 'fr'))
			.slice(0, 25);
	}

	function sortAchievements(values: string[]) {
		return [...new Set(values.map((value) => value.trim()).filter((value) => value.length > 0 && value.length <= 160))]
			.sort((a, b) => a.localeCompare(b, 'fr'))
			.slice(0, 25);
	}

	function appendSortParams(params: URLSearchParams, values: readonly FightSort[]) {
		if (values.length === 1 && values[0] === 'recent') return;
		for (const value of values) params.append('tri', value);
	}

	function libraryUrl(changes: FilterChanges) {
		const params = new URLSearchParams();
		const q = (changes.q ?? searchInput.trim()).slice(0, 120);
		if (q) params.set('q', q);
		const members = sortMembers(changes.members ?? data.filters.members);
		for (const member of members) params.append('member', member);
		const donjon = changes.donjon ?? (selectedDungeon?.id ?? '');
		if (donjon) params.set('donjon', donjon);
		const achievements = donjon ? sortAchievements(changes.achievements ?? currentAchievements) : [];
		for (const achievement of achievements) params.append('achievement', achievement);
		const author = (changes.author ?? authorInput.trim()).trim().slice(0, 80);
		if (author) params.set('auteur', author);
		const version = (changes.version ?? versionFilter).trim();
		if (version) params.set('version', version);
		const composition = changes.composition ?? compositionMode;
		if (members.length && composition === 'exacte') params.set('composition', 'exacte');
		for (const field of Object.keys(boundRules) as BoundField[]) {
			const value = changes[field] !== undefined ? changes[field] : parseBoundInput(inputFor(field), field);
			if (value !== null && value !== undefined) {
				const param = field === 'turnsMin' ? 'tours_min'
					: field === 'turnsMax' ? 'tours_max'
						: field === 'durationMin' ? 'duree_min'
							: field === 'durationMax' ? 'duree_max'
								: field === 'levelMin' ? 'niveau_min' : 'niveau_max';
				params.set(param, String(value));
			}
		}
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
		const author = url.searchParams.get('auteur');
		if (author) url.searchParams.set('auteur', normalize(author));
		return url.pathname + url.search;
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
		const fights = needle
			? localCatalog.filter((fight) => normalize([fight.title, ...fight.bosses].join(' ')).includes(needle))
			: localCatalog;
		return {
			fights, total: fights.length, page: 1, totalPages: 1, limit: 20,
			suggestions: suggestionsFromFights(fights), suggestionTotal: fights.length,
			selectedDungeon: null, dungeonAchievements: [],
			filters: {
				q, members: [], donjon: '', achievements: [], author: '', version: '', composition: 'partielle',
				turnsMin: null, turnsMax: null, durationMin: null, durationMax: null, levelMin: null, levelMax: null,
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
		clearTimeout(liveSearchTimer);
		liveSearchTimer = undefined;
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
		clearTimeout(liveSearchTimer);
		liveSearchTimer = undefined;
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
			const payload = await response.json() as LibrarySearchResponse;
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
		const draftAchievements = stillSelected ? [...currentAchievements] : [];
		searchInput = nextValue;
		open = true;
		activeIndex = -1;
		if (!stillSelected) {
			selectedDungeon = null;
			dungeonAchievements = [];
			currentAchievements = [];
		}
		const changes: FilterChanges = { ...baseChanges(), q: trimmed, donjon: draftDonjon, achievements: draftAchievements, page: undefined };
		replaceLibraryUrl(changes);
		liveSearch(changes);
	}

	function selectSuggestion(title: string, encounterId: string) {
		searchInput = title;
		open = false;
		activeIndex = -1;
		selectedDungeon = { id: encounterId, title };
		dungeonAchievements = [];
		currentAchievements = [];
		const changes: FilterChanges = { ...baseChanges(), q: title, donjon: encounterId, achievements: [], page: undefined };
		replaceLibraryUrl(changes);
		liveSearch(changes, { immediate: true });
	}

	function clearDungeon() {
		searchInput = '';
		open = false;
		activeIndex = -1;
		selectedDungeon = null;
		dungeonAchievements = [];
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
		const next = currentAchievements.includes(name)
			? currentAchievements.filter((value) => value !== name)
			: sortAchievements([...currentAchievements, name]);
		currentAchievements = next;
		applyFilterChanges({ achievements: next });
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
				...baseChanges(),
				q: searchInput.trim(), donjon: selectedDungeon?.id ?? '', achievements: currentAchievements,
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
			q: '', members: [], donjon: '', achievements: [], author: '', version: '', composition: 'partielle',
			turnsMin: null, turnsMax: null, durationMin: null, durationMax: null, levelMin: null, levelMax: null,
			tri: [], page: undefined
		});
	}
</script>
<svelte:window onclick={(event) => { if (event.target instanceof Element && !event.target.closest('.filter-sort-add')) document.querySelectorAll<HTMLDetailsElement>('.filter-sort-add[open]').forEach((details) => { details.open = false; }); }} />
<Seo title="Combats — Dofight" description="Recherche et filtre les combats DOFUS publiés par la communauté : donjon, classe, succès, auteur, tours, durée et niveau." />
<h1 class="sr-only">Combats</h1>
{#if form?.message}<p class="notice" role="status">{form.message}</p>{/if}
<div class="library-main">
		<div class="filter-panel library-filter-panel">
			<div class="filter-search-wrap">
				<SearchCombobox inputId="library-search" listId="library-suggestions" optionPrefix="library-option"
					label="Recherche" wrapperClass="filter-search" ariaLabel="Combats proposés" placeholder="Donjon / boss" maxlength={120}
					value={searchInput} options={comboOptions} total={suggestionTotal} loading={loadingSuggestions}
					{open} {activeIndex} emptyText="Aucun combat ne correspond à ta recherche."
					onsearch={handleSearch} onselect={(option) => selectSuggestion(option.title, option.id)}
					onoptionhover={(index) => { const option = comboOptions[index]; if (option) prefetchSuggestion(option); }}
					onfocus={openSuggestions} onblur={() => { open = false; activeIndex = -1; }} onkeydown={handleKeydown} />
				{#if selectedDungeon}
					<div class="selected-dungeon">
						<span class="sr-only">Donjon sélectionné : <strong>{selectedDungeon.title}</strong></span>
						<button type="button" class="filter-chip selected-dungeon-clear" onclick={clearDungeon} aria-label={`Retirer le donjon ${selectedDungeon.title}`}>×</button>
					</div>
				{/if}
			</div>
			<label class="filter-author">Auteur
				<input id="library-author" type="search" maxlength="80" value={authorInput} oninput={(event) => handleAuthorInput(event.currentTarget.value)} placeholder="Pseudo" />
			</label>
			<div class="filter-achievements" role="group" aria-label="Succès" aria-describedby="achievement-help">
				<span class="filter-label">Succès{currentAchievements.length > 0 ? ` (${currentAchievements.length})` : ''}</span>
				<p class="sr-only" id="achievement-help">{achievementHint}</p>
				{#if selectedDungeon && dungeonAchievements.length}
					<div class="filter-achievement-list">
						{#each dungeonAchievements as name}
							{@const checked = currentAchievements.includes(name)}
							<label class="achievement-check">
								<input type="checkbox" checked={checked} onchange={() => toggleAchievement(name)} />{name}
							</label>
						{/each}
					</div>
				{:else}
					<span class="field-hint">{selectedDungeon ? 'Aucun succès' : 'Choisis un donjon'}</span>
				{/if}
			</div>
			<label class="filter-composition">Composition
				<select value={compositionMode} disabled={data.filters.members.length === 0} title="Partielle : contient les classes choisies. Exacte : mêmes classes et même nombre." onchange={(event) => setComposition(event.currentTarget.value)}>
					<option value="partielle">Partielle</option>
					<option value="exacte">Exacte</option>
				</select>
			</label>
			<label class="filter-version">Version
				<select value={versionFilter} title="Versions utilisées par les combats de la bibliothèque" onchange={(event) => setVersion(event.currentTarget.value)}>
					<option value="">Toutes</option>
					{#each data.gameVersions as version}<option value={version}>{version}</option>{/each}
				</select>
			</label>
			<label class="filter-sort-label">Trier par
				<select value={sorts[0]} title={fightSortLabel(sorts[0])} onchange={(event) => setSort(0, event.currentTarget.value)}>
					{#each sortOptionsFor(0) as option}<option value={option.value}>{option.label}</option>{/each}
				</select>
			</label>
			{#if addableSorts.length > 0 || sorts.length > 1}
				<details class="filter-sort-add">
					<summary class="secondary" aria-label={sorts.length > 1 ? `Tris de la bibliothèque (${sorts.length})` : 'Ajouter un tri'} title={sorts.length > 1 ? 'Modifier les tris' : 'Ajouter un tri'} onkeydown={(event) => { if (event.key === 'Escape') { const details = event.currentTarget.parentElement; if (details instanceof HTMLDetailsElement && details.open) { details.open = false; event.currentTarget.focus(); } } }}>{sorts.length > 1 ? '+' + (sorts.length - 1) : '+'}</summary>
					<div class="filter-sort-menu">
						{#each sorts.slice(1) as value, offset (value)}
							{@const index = offset + 1}
							<div class="filter-sort-extra">
								<label>Puis par
									<select value={value} title={fightSortLabel(value)} aria-label={'Tri n° ' + (index + 1) + ' (Puis par)'} onchange={(event) => setSort(index, event.currentTarget.value)}>
										{#each sortOptionsFor(index) as option}<option value={option.value}>{option.label}</option>{/each}
									</select>
								</label>
								<button type="button" class="secondary filter-sort-remove" aria-label={'Retirer le tri : ' + fightSortLabel(value)} title="Retirer ce tri" onclick={() => removeSort(index)}>×</button>
							</div>
						{/each}
						{#if sorts.length > 1 && addableSorts.length > 0}<div class="filter-sort-menu-sep" aria-hidden="true"></div>{/if}
						{#each addableSorts as option}
							<button type="button" onclick={(event) => { addSort(option.value); event.currentTarget.closest('details')?.removeAttribute('open'); }}>{option.label}</button>
						{/each}
					</div>
				</details>
			{/if}
			<div class="saved-filters" role="group" aria-labelledby="saved-filters-title">
				<h2 id="saved-filters-title" class="filter-label">Mes filtres enregistrés {#if data.loggedIn}<span class="sample">{data.savedFilters.length}/{SAVED_FILTER_LIMIT}</span>{/if}</h2>
				<div class="saved-filters-controls">
					{#if data.savedFiltersUnavailable}
						<p class="field-hint">Tes filtres enregistrés sont momentanément indisponibles.</p>
					{/if}
					{#if data.loggedIn}
						<div class="saved-filter-picker">
							<select id="saved-filter-select" aria-label="Filtre enregistré" value={activeSavedFilter?.id ?? ''} title={activeSavedFilter ? (activeSavedFilter.summary || activeSavedFilter.name) : 'Choisir un filtre enregistré'} onchange={(event) => applySavedFilter(event.currentTarget.value)}>
								<option value="" disabled>{data.savedFilters.length ? 'Choisir un filtre…' : 'Aucun filtre enregistré'}</option>
								{#each data.savedFilters as saved (saved.id)}
									<option value={saved.id} title={saved.summary || saved.name}>{saved.name}</option>
								{/each}
							</select>
						</div>
						{#if activeSavedFilter}
							<form class="saved-filter-delete-form" method="POST" action={currentLibraryAction}>
								<input type="hidden" name="intent" value="delete" />
								<input type="hidden" name="id" value={activeSavedFilter.id} />
								<button class="secondary saved-filter-delete" type="submit" aria-label={`Supprimer le filtre enregistré ${activeSavedFilter.name}`} title="Supprimer ce filtre enregistré">Supprimer</button>
							</form>
						{/if}
						{#if currentQuery}
							<form class="saved-filter-form" method="POST" action={currentLibraryAction}>
								<input type="hidden" name="intent" value="save" />
								<input type="hidden" name="query" value={currentQuery} />
								<label class="sr-only" for="saved-filter-name">Nom du filtre</label>
								<input id="saved-filter-name" name="name" value={failedFilterName} maxlength={SAVED_FILTER_NAME_MAX} required placeholder="Nom du filtre" />
								<button class="button" type="submit" aria-label="Enregistrer ce filtre" title="Enregistrer ce filtre">Enregistrer</button>
							</form>
						{:else}
							<p class="field-hint">Règle des critères pour enregistrer un filtre.</p>
						{/if}
					{:else}
						<p class="field-hint"><a class="muted-link" href={'/connexion?next=' + encodeURIComponent(currentLibraryAction)}>Connecte-toi</a> pour créer et réappliquer tes filtres enregistrés en un clic.</p>
					{/if}
				</div>
			</div>
			<button class="secondary filter-reset" aria-label="Réinitialiser" title="Réinitialiser les filtres" onclick={resetFilters}>↺</button>
			<fieldset class="filter-ranges">
				<legend class="sr-only">Fourchettes</legend>
				<div class="filter-ranges-grid">
					<div class="filter-range">
						<span class="filter-label">Tours</span>
						<div class="range-inputs">
							<input type="number" min="1" max="1000" inputmode="numeric" value={turnsMinInput} oninput={(event) => handleBoundInput('turnsMin', event.currentTarget.value)} aria-label="Tours minimum" placeholder="min" />
							<span class="range-sep" aria-hidden="true">–</span>
							<input type="number" min="1" max="1000" inputmode="numeric" value={turnsMaxInput} oninput={(event) => handleBoundInput('turnsMax', event.currentTarget.value)} aria-label="Tours maximum" placeholder="max" />
						</div>
					</div>
					<div class="filter-range">
						<span class="filter-label">Durée (min)</span>
						<div class="range-inputs">
							<input type="number" min="0" max="1440" inputmode="numeric" value={durationMinInput} oninput={(event) => handleBoundInput('durationMin', event.currentTarget.value)} aria-label="Durée minimum en minutes" placeholder="min" />
							<span class="range-sep" aria-hidden="true">–</span>
							<input type="number" min="0" max="1440" inputmode="numeric" value={durationMaxInput} oninput={(event) => handleBoundInput('durationMax', event.currentTarget.value)} aria-label="Durée maximum en minutes" placeholder="max" />
						</div>
					</div>
					<div class="filter-range">
						<span class="filter-label">Niveau</span>
						<div class="range-inputs">
							<input type="number" min="1" max="200" inputmode="numeric" value={levelMinInput} oninput={(event) => handleBoundInput('levelMin', event.currentTarget.value)} aria-label="Niveau minimum du donjon" placeholder="min" />
							<span class="range-sep" aria-hidden="true">–</span>
							<input type="number" min="1" max="200" inputmode="numeric" value={levelMaxInput} oninput={(event) => handleBoundInput('levelMax', event.currentTarget.value)} aria-label="Niveau maximum du donjon" placeholder="max" />
						</div>
					</div>
				</div>
			</fieldset>
			<div class="filter-classes" role="group" aria-label="Classes" aria-describedby="classes-help">
				<span class="filter-label">Classes{data.filters.members.length > 0 ? ` (${data.filters.members.length})` : ''}</span>
				<p class="sr-only" id="classes-help">Toutes les classes choisies doivent être présentes dans le combat. Choisis « Composition exacte » pour exclure les autres classes.</p>
				<div class="filter-chips">
					<button type="button" class="filter-chip" class:current={data.filters.members.length === 0} aria-pressed={data.filters.members.length === 0} onclick={clearMembers}>Toutes</button>
					{#each data.classes as option}
						{@const active = data.filters.members.includes(option.name)}
						<button type="button" class="filter-chip" class:current={active} aria-pressed={active} onclick={() => toggleMember(option.name)}>
							{#if option.image}<img src={option.image} alt="" width="16" height="16" loading="lazy" use:hideOnError />{/if}{option.name}
						</button>
					{/each}
				</div>
			</div>
		</div>
		{#if searchError}
			<p class="notice search-error" role="status">{searchError} <button type="button" class="secondary" onclick={retrySearch}>Réessayer</button></p>
		{/if}
		<p class="result-count" aria-live="polite">{viewTotal} combat{viewTotal === 1 ? '' : 's'}{#if viewFights.length < viewTotal}{' · '}{viewFights.length} affichés{/if}</p>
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
					<p class="notice search-error" role="status">{loadMoreError} <button type="button" class="secondary" onclick={loadMore}>Réessayer</button></p>
				{/if}
			</div>
		{/if}
	</div>
