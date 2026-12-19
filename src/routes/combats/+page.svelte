<script lang="ts">
	import FightRow from '#lib/components/FightRow.svelte';
	import SearchCombobox from '#lib/components/SearchCombobox.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { hideOnError } from '#lib/actions.js';
	import { addFightSort, fightSortKey, fightSortLabel, fightSortOptions, isFightSort, removeFightSort, setFightSort, type FightSuggestion, type FightSort } from '#lib/catalogue.js';
	import { goto } from '$app/navigation';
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

	let pendingSorts = $state<FightSort[] | null>(null);
	const sorts = $derived<FightSort[]>(pendingSorts ?? data.filters.tri);
	const usedSortKeys = $derived(new Set(sorts.map((value) => fightSortKey(value))));
	const addableSorts = $derived(fightSortOptions.filter((option) => !usedSortKeys.has(option.key)));
	const achievementHint = $derived(data.selectedDungeon
		? (data.dungeonAchievements.length ? '' : 'Ce donjon n’a pas de succès à filtrer.')
		: 'Sélectionne un donjon ci-dessus pour pouvoir filtrer par succès.');
	const selectedTitle = $derived(data.selectedDungeon?.title ?? '');
	let searchInput = $state(untrack(() => data.filters.q || data.selectedDungeon?.title || ''));
	let open = $state(false);
	let activeIndex = $state(-1);
	let suggestions = $state<FightSuggestion[]>([]);
	let suggestionTotal = $state(0);
	let loadingSuggestions = $state(false);
	let navigating = $state(false);
	let searchTimer: ReturnType<typeof setTimeout> | undefined;
	let suggestionTimer: ReturnType<typeof setTimeout> | undefined;
	let suggestionSeq = 0;
	let navigationSeq = 0;
	let comboOptions = $derived(suggestions.map((fight) => ({
		id: fight.encounter_id, title: fight.title, level: fight.level, bosses: fight.boss_details, is_demo: fight.is_demo
	})));

	$effect(() => {
		searchInput = data.filters.q || selectedTitle;
	});

	onDestroy(() => {
		clearTimeout(searchTimer);
		clearTimeout(suggestionTimer);
	});

	let pageNumbers = $derived.by(() => {
		const total = data.totalPages;
		const current = data.page;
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
		const q = changes.q ?? (page.url.searchParams.get('q') ?? '');
		if (q) params.set('q', q);
		const members = sortMembers(changes.members ?? page.url.searchParams.getAll('member'));
		for (const member of members) params.append('member', member);
		const donjon = changes.donjon ?? (page.url.searchParams.get('donjon') ?? '');
		if (donjon) params.set('donjon', donjon);
		const achievement = changes.achievement ?? (page.url.searchParams.get('achievement') ?? '');
		if (achievement) params.set('achievement', achievement);
		appendSortParams(params, changes.tri ?? sorts);
		if (changes.page && changes.page > 1) params.set('page', String(changes.page));
		const search = params.toString();
		return new URL(page.url.pathname + (search ? '?' + search : ''), page.url.origin);
	}

	function pageHref(number: number) {
		return libraryUrl({ page: number }).href;
	}

	async function navigateTo(changes: FilterChanges, replace = true) {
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
		clearTimeout(searchTimer);
		clearTimeout(suggestionTimer);
		searchTimer = undefined;
		suggestionTimer = undefined;
		searchInput = data.filters.q || selectedTitle;
		suggestionSeq += 1;
		loadingSuggestions = false;
	}

	async function loadSuggestions(query: string, donjon: string, achievement: string) {
		const seq = ++suggestionSeq;
		loadingSuggestions = true;
		clearTimeout(suggestionTimer);
		suggestionTimer = setTimeout(async () => {
			const params = new URLSearchParams();
			if (query.trim()) params.set('q', query.trim());
			for (const member of data.filters.members) params.append('member', member);
			if (donjon) params.set('donjon', donjon);
			if (achievement) params.set('achievement', achievement);
			appendSortParams(params, sorts);
			try {
				const response = await fetch('/api/combats/suggestions?' + params.toString());
				if (!response.ok) throw new Error();
				const payload = await response.json() as { suggestions?: FightSuggestion[]; total?: number };
				if (seq !== suggestionSeq) return;
				suggestions = Array.isArray(payload.suggestions) ? payload.suggestions : [];
				suggestionTotal = Number(payload.total ?? suggestions.length);
			} catch {
				if (seq !== suggestionSeq) return;
				suggestions = [];
				suggestionTotal = 0;
			} finally {
				if (seq === suggestionSeq) loadingSuggestions = false;
			}
		}, 180);
	}

	function handleSearch(value: string) {
		const editedDungeon = Boolean(data.selectedDungeon) && value !== selectedTitle;
		const draftDonjon = editedDungeon ? '' : data.filters.donjon;
		const draftAchievement = editedDungeon ? '' : data.filters.achievement;
		searchInput = value;
		open = true;
		activeIndex = -1;
		suggestions = [];
		suggestionTotal = 0;
		loadSuggestions(value, draftDonjon, draftAchievement);
		clearTimeout(searchTimer);
		searchTimer = setTimeout(() => {
			void navigateTo({ q: value.trim(), donjon: draftDonjon, achievement: draftAchievement, page: undefined });
		}, 300);
	}

	function selectSuggestion(title: string, encounterId: string) {
		cancelPendingSearch();
		searchInput = title;
		open = false;
		activeIndex = -1;
		void navigateTo({ q: title, donjon: encounterId, achievement: '', page: undefined });
	}

	function clearDungeon() {
		cancelPendingSearch();
		searchInput = '';
		open = false;
		activeIndex = -1;
		void navigateTo({ q: '', donjon: '', achievement: '', page: undefined });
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
		if (!suggestions.length) loadSuggestions(searchInput, data.filters.donjon, data.filters.achievement);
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
<div class="page-heading">
	<h1>Combats</h1>
	<p>Recherche et filtre les combats publiés par la communauté.</p>
</div>
<div class="filter-panel">
	{#if data.selectedDungeon}
		<div class="selected-dungeon">
			<span class="label-text">Donjon sélectionné</span>
			<strong>{data.selectedDungeon.title}</strong>
			<button type="button" class="filter-chip" onclick={clearDungeon}>Retirer</button>
		</div>
	{/if}
	<SearchCombobox inputId="library-search" listId="library-suggestions" optionPrefix="library-option"
		label="Recherche" wrapperClass="filter-search" ariaLabel="Combats proposés" placeholder="Nom du donjon ou du boss"
		value={searchInput} options={comboOptions} total={suggestionTotal} loading={loadingSuggestions}
		{open} {activeIndex} emptyText="Aucun combat ne correspond à ta recherche."
		onsearch={handleSearch} onselect={(option) => selectSuggestion(option.title, option.id)}
		onfocus={openSuggestions} onblur={() => { open = false; activeIndex = -1; }} onkeydown={handleKeydown} />
	<label>Succès
		{#if data.selectedDungeon && data.dungeonAchievements.length}
			<select value={data.filters.achievement} onchange={(event) => setAchievement(event.currentTarget.value)}>
				<option value="">Tous les succès</option>
				{#each data.dungeonAchievements as name}<option value={name}>{name}</option>{/each}
			</select>
		{:else}
			<select value="" disabled aria-describedby={achievementHint ? 'achievement-help' : undefined}><option value="">{data.selectedDungeon ? 'Aucun succès disponible' : 'Choisis d’abord un donjon'}</option></select>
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
<p class="result-count" aria-live="polite">{data.total} combat{data.total === 1 ? '' : 's'}{#if data.totalPages > 1} · Page {data.page} sur {data.totalPages}{/if}</p>
<div class="fight-list" aria-busy={navigating}>
	{#each data.fights as fight (fight.id)}
		<FightRow {fight} />
	{:else}<div class="empty">Aucun combat trouvé. Essaie une autre recherche ou réinitialise les filtres.</div>{/each}
</div>
{#if data.totalPages > 1}
	<nav class="pagination" aria-label="Pagination des combats">
		{#if data.page > 1}
			<a class="pagination-link" href={pageHref(data.page - 1)} onclick={(event) => goToPage(data.page - 1, event)} aria-label="Page précédente">← Précédent</a>
		{:else}
			<span class="pagination-link disabled" aria-disabled="true">← Précédent</span>
		{/if}
		{#each pageNumbers as number, index}
			{#if index > 0 && number - pageNumbers[index - 1] > 1}<span class="pagination-gap" aria-hidden="true">…</span>{/if}
			{#if number === data.page}
				<span class="pagination-link current" aria-current="page">{number}</span>
			{:else}
				<a class="pagination-link" href={pageHref(number)} onclick={(event) => goToPage(number, event)} aria-label={'Page ' + number}>{number}</a>
			{/if}
		{/each}
		{#if data.page < data.totalPages}
			<a class="pagination-link" href={pageHref(data.page + 1)} onclick={(event) => goToPage(data.page + 1, event)} aria-label="Page suivante">Suivant →</a>
		{:else}
			<span class="pagination-link disabled" aria-disabled="true">Suivant →</span>
		{/if}
	</nav>
{/if}
