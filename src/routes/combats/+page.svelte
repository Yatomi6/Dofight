<script lang="ts">
	import FightRow from '#lib/components/FightRow.svelte';
	import SearchCombobox from '#lib/components/SearchCombobox.svelte';
	import { hideOnError } from '#lib/actions.js';
	import type { FightSuggestion, FightSort } from '#lib/catalogue.js';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { onDestroy, untrack } from 'svelte';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();

	const sort = $derived<FightSort>(data.filters.tri);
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

	function libraryUrl(changes: { q?: string; member?: string; donjon?: string; achievement?: string; tri?: string; page?: number }) {
		const next = new URL(page.url.href);
		const values = {
			q: changes.q ?? (page.url.searchParams.get('q') ?? ''),
			member: changes.member ?? (page.url.searchParams.get('member') ?? ''),
			donjon: changes.donjon ?? (page.url.searchParams.get('donjon') ?? ''),
			achievement: changes.achievement ?? (page.url.searchParams.get('achievement') ?? ''),
			tri: changes.tri ?? (page.url.searchParams.get('tri') ?? ''),
			page: changes.page && changes.page > 1 ? String(changes.page) : ''
		};
		for (const [key, value] of Object.entries(values)) {
			if (value) next.searchParams.set(key, value);
			else next.searchParams.delete(key);
		}
		return next;
	}

	function pageHref(number: number) {
		return libraryUrl({ page: number }).href;
	}

	async function navigateTo(changes: { q?: string; member?: string; donjon?: string; achievement?: string; tri?: string; page?: number }, replace = true) {
		const next = libraryUrl(changes);
		if (next.href === page.url.href) return;
		navigating = true;
		try {
			await goto(next, { replace, reset: false });
		} catch {
			// Navigation annulée par une nouvelle action.
		} finally {
			navigating = false;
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
			if (data.filters.member) params.set('member', data.filters.member);
			if (donjon) params.set('donjon', donjon);
			if (achievement) params.set('achievement', achievement);
			if (data.filters.tri === 'ancien') params.set('tri', 'ancien');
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

	function setMember(member: string) {
		cancelPendingSearch();
		open = false;
		void navigateTo({ member, page: undefined });
	}

	function setAchievement(achievement: string) {
		cancelPendingSearch();
		void navigateTo({ achievement, page: undefined });
	}

	function setSort(value: string) {
		cancelPendingSearch();
		void navigateTo({ tri: value === 'ancien' ? 'ancien' : '', page: undefined });
	}

	function resetFilters() {
		cancelPendingSearch();
		searchInput = '';
		open = false;
		activeIndex = -1;
		void navigateTo({ q: '', member: '', donjon: '', achievement: '', tri: '', page: undefined });
	}

	function goToPage(number: number, event: MouseEvent) {
		if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
		event.preventDefault();
		cancelPendingSearch();
		void navigateTo({ page: number }, false);
	}
</script>
<svelte:head><title>Combats — Dofight</title></svelte:head>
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
	{#if data.selectedDungeon && data.dungeonAchievements.length}
		<label>Succès<select value={data.filters.achievement} onchange={(event) => setAchievement(event.currentTarget.value)}><option value="">Tous les succès</option>{#each data.dungeonAchievements as name}<option value={name}>{name}</option>{/each}</select></label>
	{/if}
	<label>Trier par<select value={sort} onchange={(event) => setSort(event.currentTarget.value)}><option value="recent">Plus récents</option><option value="ancien">Plus anciens</option></select></label>
	<div class="filter-classes" role="group" aria-label="Classe">
		<span class="label-text">Classe</span>
		<div class="filter-chips">
			<button type="button" class="filter-chip" class:current={!data.filters.member} aria-pressed={!data.filters.member} onclick={() => setMember('')}>Toutes</button>
			{#each data.classes as option}
				<button type="button" class="filter-chip" class:current={data.filters.member === option.name} aria-pressed={data.filters.member === option.name} onclick={() => setMember(data.filters.member === option.name ? '' : option.name)}>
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
