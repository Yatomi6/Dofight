<script lang="ts">
	import { onDestroy, onMount, untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import SearchCombobox from '#lib/components/SearchCombobox.svelte';
	import { hideOnError } from '#lib/actions.js';
	import { GAME_VERSION_MAX_LENGTH, GAME_VERSION_PATTERN, initialGameVersion, isValidParticipantLevel, LATEST_GAME_VERSION, normalize, normalizeParticipantLevelInput, PARTICIPANT_LEVEL_MAX, PARTICIPANT_LEVEL_MIN, type ClassOption, type DungeonDetails, type DungeonOption } from '#lib/catalogue.js';
	import { MAX_SCREENSHOTS_PER_FIGHT, type FightScreenshot, type ScreenshotKind } from '#lib/community.js';
	import { compressScreenshot, formatImageSize, screenshotTargetBytes } from '#lib/imageCompression.js';
	import { renderMarkdown } from '#lib/markdown.js';
	import { createSearchCache } from '#lib/searchCache.js';

	type Slot = { key: number; classId: string; level: string; stuff: string };
	type ScreenshotItem = {
		key: string;
		existingId?: string;
		file?: File;
		previewUrl: string;
		caption: string;
		kind: ScreenshotKind;
		originalName: string;
		originalSize: number;
		size: number;
		optimized: boolean;
	};

	function buildScreenshotManifest(items: readonly ScreenshotItem[]) {
		let fileIndex = 0;
		return JSON.stringify(items.map((item) => {
			if (item.existingId) {
				return { type: 'existing', id: item.existingId, kind: item.kind, caption: item.caption.trim() };
			}
			return { type: 'new', fileIndex: fileIndex++, kind: item.kind, caption: item.caption.trim() };
		}));
	}

	type InitialPublication = {
		id?: string;
		encounterId: string;
		description: string;
		turns: number;
		durationSeconds: number;
		videoUrl: string;
		gameVersion: string | null;
		participants: { class_id: string; level: number; stuff: string | null }[];
		achievements: string[];
	};
	type Props = {
		data: {
			classes: ClassOption[];
			loggedIn: boolean;
			hasPseudo?: boolean;
		};
		initial?: InitialPublication;
		initialDungeon?: DungeonDetails;
		initialDungeons?: DungeonOption[];
		initialScreenshots?: FightScreenshot[];
		submitLabel?: string;
		savingLabel?: string;
		formMessage?: string;
	};

	let { data, initial, initialDungeon, initialDungeons, initialScreenshots, submitLabel = 'Publier le combat', savingLabel = 'Publication...', formMessage }: Props = $props();
	let nextKey = 1;
	const setup = untrack(() => {
		const source = initial;
		const durationSeconds = source?.durationSeconds ?? 300;
		const slots: Slot[] = source
			? source.participants.map((participant) => ({
				key: nextKey++,
				classId: participant.class_id,
				level: isValidParticipantLevel(participant.level) ? String(participant.level) : String(PARTICIPANT_LEVEL_MAX),
				stuff: participant.stuff ?? ''
			}))
			: [];
		return {
			encounterId: source?.encounterId ?? '',
			description: source?.description ?? '',
			turns: source?.turns ?? 8,
			durationSeconds,
			videoUrl: source?.videoUrl ?? '',
			gameVersion: initialGameVersion(source?.gameVersion),
			slots,
			achievements: source ? [...source.achievements] : [],
			search: initialDungeon?.encounter.title ?? ''
		};
	});
	let encounterId = $state(setup.encounterId);
	let selectedDungeon = $state<DungeonDetails | undefined>(untrack(() => initialDungeon));
	let description = $state(setup.description);
	let turns = $state(setup.turns);
	let hours = $state(Math.floor(setup.durationSeconds / 3600));
	let minutes = $state(Math.floor((setup.durationSeconds % 3600) / 60));
	let seconds = $state(setup.durationSeconds % 60);
	let videoUrl = $state(setup.videoUrl);
	let gameVersion = $state(setup.gameVersion);
	let slots = $state<Slot[]>(setup.slots);
	let levelsValid = $derived(slots.every((slot) => isValidParticipantLevel(Number(slot.level))));
	let achievements = $state<string[]>(setup.achievements);
	let screenshotItems = $state<ScreenshotItem[]>(untrack(() => [...(initialScreenshots ?? [])]
		.sort((a, b) => a.position - b.position)
		.map((shot) => ({
			key: crypto.randomUUID(),
			existingId: shot.id,
			previewUrl: shot.url,
			caption: shot.caption,
			kind: shot.kind,
			originalName: shot.caption || 'Capture existante',
			originalSize: 0,
			size: 0,
			optimized: false
		}))));
	let screenshotInput = $state<HTMLInputElement | undefined>();
	let screenshotMessage = $state('');
	let screenshotProcessing = $state(false);
	const ownedPreviewUrls = new Set<string>();
	let screenshotManifest = $derived(buildScreenshotManifest(screenshotItems));
	let descriptionPreview = $derived(renderMarkdown(description));
	let search = $state(setup.search);
	let message = $state('');
	let saving = $state(false);
	let mounted = $state(false);
	let suggestions = $state<DungeonOption[]>([]);
	let suggestionTotal = $state(0);
	let loadingSuggestions = $state(false);
	let suggestionsError = $state('');
	let loadingDungeon = $state(false);
	let open = $state(false);
	let activeIndex = $state(-1);
	let suggestionTimer: ReturnType<typeof setTimeout> | undefined;
	let prefetchTimer: ReturnType<typeof setTimeout> | undefined;
	let suggestionController: AbortController | undefined;
	let suggestionSeq = 0;
	let detailsSeq = 0;
	const suggestionCache = createSearchCache<{ dungeons: DungeonOption[]; total: number }>(40, 60_000);
	const detailsCache = createSearchCache<DungeonDetails>(60, 60_000);
	const detailsRequests = new Map<string, Promise<DungeonDetails | undefined>>();
	const initialDetails = untrack(() => initialDungeon);
	if (initialDetails) detailsCache.set(initialDetails.encounter.id, initialDetails);
	const indexedDungeons = $derived((initialDungeons ?? []).map((dungeon) => ({
		dungeon,
		title: normalize(dungeon.title),
		bosses: dungeon.bosses.map((boss) => normalize(boss.name))
	})));
	let duplicateVideo = $state<{ id: string; title: string } | null>(null);
	let checkingVideo = $state(false);
	let videoCheckSeq = 0;
	let classes = $derived(data.classes as ClassOption[]);
	let selected = $derived(selectedDungeon?.encounter);
	let selectedBosses = $derived(selectedDungeon?.bosses ?? []);
	let encounterAchievements = $derived(selectedDungeon?.achievements ?? []);
	let comboOptions = $derived(suggestions);

	onDestroy(() => {
		clearTimeout(suggestionTimer);
		clearTimeout(prefetchTimer);
		suggestionController?.abort();
		for (const url of ownedPreviewUrls) URL.revokeObjectURL(url);
		ownedPreviewUrls.clear();
	});

	function syncScreenshotInputFiles() {
		const input = screenshotInput;
		if (!input || typeof DataTransfer === 'undefined') return;
		const transfer = new DataTransfer();
		for (const item of screenshotItems) {
			if (item.file) transfer.items.add(item.file);
		}
		input.files = transfer.files;
	}

	$effect(() => {
		void screenshotInput;
		void screenshotItems;
		syncScreenshotInputFiles();
	});

	async function handleScreenshotUpload(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const selected = Array.from(input.files ?? []);
		if (!selected.length) {
			syncScreenshotInputFiles();
			return;
		}
		input.value = '';
		screenshotMessage = '';
		const room = MAX_SCREENSHOTS_PER_FIGHT - screenshotItems.length;
		if (room <= 0) {
			screenshotMessage = `Limite de ${MAX_SCREENSHOTS_PER_FIGHT} captures atteinte.`;
			syncScreenshotInputFiles();
			return;
		}
		const accepted = selected.slice(0, room);
		if (selected.length > room) {
			screenshotMessage = `Seules les ${room} premières captures ont été ajoutées (limite de ${MAX_SCREENSHOTS_PER_FIGHT}).`;
		}
		const queuedBytes = screenshotItems.reduce((total, item) => total + (item.file?.size ?? 0), 0);
		const targetBytes = screenshotTargetBytes(accepted.length, queuedBytes);
		screenshotProcessing = true;
		try {
			for (const file of accepted) {
				try {
					const result = await compressScreenshot(file, { targetBytes });
					const previewUrl = URL.createObjectURL(result.file);
					ownedPreviewUrls.add(previewUrl);
					screenshotItems = [...screenshotItems, {
						key: crypto.randomUUID(),
						file: result.file,
						previewUrl,
						caption: '',
						kind: 'autre',
						originalName: file.name,
						originalSize: result.originalSize,
						size: result.size,
						optimized: result.optimized
					}];
				} catch (error) {
					screenshotMessage = error instanceof Error ? error.message : 'Impossible de préparer cette capture.';
				}
			}
		} finally {
			screenshotProcessing = false;
			syncScreenshotInputFiles();
		}
	}

	function updateScreenshotCaption(key: string, caption: string) {
		screenshotItems = screenshotItems.map((item) => item.key === key ? { ...item, caption } : item);
	}

	function toggleScreenshotEnd(key: string) {
		screenshotItems = screenshotItems.map((item) => {
			if (item.key === key) return { ...item, kind: item.kind === 'fin_combat' ? 'autre' : 'fin_combat' };
			return item.kind === 'fin_combat' ? { ...item, kind: 'autre' } : item;
		});
	}

	function moveScreenshot(key: string, direction: -1 | 1) {
		const index = screenshotItems.findIndex((item) => item.key === key);
		const target = index + direction;
		if (index < 0 || target < 0 || target >= screenshotItems.length) return;
		const next = [...screenshotItems];
		const [item] = next.splice(index, 1);
		if (item) next.splice(target, 0, item);
		screenshotItems = next;
	}

	function removeScreenshotItem(key: string) {
		const item = screenshotItems.find((entry) => entry.key === key);
		if (item && !item.existingId && ownedPreviewUrls.has(item.previewUrl)) {
			URL.revokeObjectURL(item.previewUrl);
			ownedPreviewUrls.delete(item.previewUrl);
		}
		screenshotItems = screenshotItems.filter((entry) => entry.key !== key);
	}

	function screenshotSizeLabel(item: ScreenshotItem) {
		if (item.optimized && item.size < item.originalSize) {
			return `${formatImageSize(item.size)} en WebP après optimisation (${formatImageSize(item.originalSize)} avant)`;
		}
		return `${formatImageSize(item.size)} · fichier d’origine conservé`;
	}

	$effect(() => {
		const value = videoUrl.trim();
		const exclude = initial?.id && /^[a-z0-9-]{1,100}$/.test(initial.id) ? initial.id : '';
		if (!mounted) return;
		const seq = ++videoCheckSeq;
		duplicateVideo = null;
		if (!/^https?:\/\/\S+$/i.test(value)) {
			checkingVideo = false;
			return;
		}
		checkingVideo = true;
		const timer = setTimeout(async () => {
			try {
				const params = new URLSearchParams({ url: value });
				if (exclude) params.set('exclude', exclude);
				const response = await fetch('/api/combats/check-video?' + params.toString());
				if (!response.ok) throw new Error();
				const payload = await response.json() as { duplicate?: boolean; fight?: { id: string; title: string } | null };
				if (seq !== videoCheckSeq) return;
				duplicateVideo = payload.duplicate && payload.fight ? payload.fight : null;
			} catch {
				if (seq === videoCheckSeq) duplicateVideo = null;
			} finally {
				if (seq === videoCheckSeq) checkingVideo = false;
			}
		}, 450);
		return () => clearTimeout(timer);
	});

	function localDungeonMatches(query: string) {
		const needle = normalize(query.trim());
		const matches = needle
			? indexedDungeons.filter((entry) => entry.title.includes(needle) || entry.bosses.some((name) => name.includes(needle)))
			: indexedDungeons;
		return { dungeons: matches.slice(0, 20).map((entry) => entry.dungeon), total: matches.length };
	}

	function scheduleDetailsPrefetch(id: string | undefined) {
		clearTimeout(prefetchTimer);
		prefetchTimer = undefined;
		if (!id || detailsCache.get(id)) return;
		prefetchTimer = setTimeout(() => { void fetchDungeon(id); }, 140);
	}

	function applySuggestions(result: { dungeons: DungeonOption[]; total: number }) {
		suggestions = result.dungeons;
		suggestionTotal = result.total;
		scheduleDetailsPrefetch(result.dungeons[0]?.id);
	}

	function loadSuggestions(query: string, options: { immediate?: boolean } = {}) {
		clearTimeout(suggestionTimer);
		suggestionTimer = undefined;
		const seq = ++suggestionSeq;
		suggestionsError = '';
		const safeQuery = query.trim().slice(0, 120);
		if (indexedDungeons.length) {
			suggestionController?.abort();
			suggestionController = undefined;
			loadingSuggestions = false;
			applySuggestions(localDungeonMatches(safeQuery));
			return;
		}
		const cacheKey = normalize(safeQuery);
		const cached = suggestionCache.get(cacheKey);
		if (cached) {
			suggestionController?.abort();
			suggestionController = undefined;
			loadingSuggestions = false;
			applySuggestions(cached);
			return;
		}
		suggestionController?.abort();
		const controller = new AbortController();
		suggestionController = controller;
		loadingSuggestions = true;
		const run = async () => {
			try {
				const response = await fetch('/api/dungeons?q=' + encodeURIComponent(safeQuery) + '&limit=20', { signal: controller.signal });
				if (!response.ok) throw new Error();
				const payload = await response.json() as { dungeons?: DungeonOption[]; total?: number };
				if (seq !== suggestionSeq) return;
				const dungeons = Array.isArray(payload.dungeons) ? payload.dungeons : [];
				const result = { dungeons, total: Number(payload.total ?? dungeons.length) };
				suggestionCache.set(cacheKey, result);
				applySuggestions(result);
			} catch {
				if (seq !== suggestionSeq || controller.signal.aborted) return;
				suggestions = [];
				suggestionTotal = 0;
				suggestionsError = 'Recherche de donjons indisponible. Réessaie.';
			} finally {
				if (seq === suggestionSeq) loadingSuggestions = false;
			}
		};
		if (options.immediate) void run();
		else suggestionTimer = setTimeout(() => void run(), 40);
	}

	async function fetchDungeon(id: string): Promise<DungeonDetails | undefined> {
		const cached = detailsCache.get(id);
		if (cached) return cached;
		const inFlight = detailsRequests.get(id);
		if (inFlight) return inFlight;
		const request = (async () => {
			try {
				const response = await fetch('/api/dungeons/' + encodeURIComponent(id));
				if (!response.ok) return undefined;
				const details = await response.json() as DungeonDetails;
				detailsCache.set(id, details);
				return details;
			} catch {
				return undefined;
			} finally {
				detailsRequests.delete(id);
			}
		})();
		detailsRequests.set(id, request);
		return request;
	}

	async function selectEncounter(entry: { id: string; title: string }) {
		const seq = ++detailsSeq;
		const cached = detailsCache.get(entry.id);
		encounterId = entry.id;
		search = cached?.encounter.title ?? entry.title;
		open = false;
		activeIndex = -1;
		achievements = [];
		message = '';
		if (cached) {
			selectedDungeon = cached;
			encounterId = cached.encounter.id;
			loadingDungeon = false;
			return;
		}
		selectedDungeon = undefined;
		loadingDungeon = true;
		const details = await fetchDungeon(entry.id);
		if (seq !== detailsSeq) return;
		if (details) {
			selectedDungeon = details;
			encounterId = details.encounter.id;
			search = details.encounter.title;
		} else {
			encounterId = '';
			message = 'Impossible de charger ce donjon. Réessaie.';
		}
		loadingDungeon = false;
	}

	function clearSelection() {
		detailsSeq += 1;
		loadingDungeon = false;
		selectedDungeon = undefined;
		encounterId = '';
		search = '';
		open = true;
		activeIndex = -1;
		achievements = [];
		loadSuggestions('', { immediate: true });
	}

	function addSlot(classId: string) {
		if (slots.length >= 8) return;
		slots = [...slots, { key: nextKey++, classId, level: String(PARTICIPANT_LEVEL_MAX), stuff: '' }];
	}

	function removeSlot(key: number) {
		slots = slots.filter((slot) => slot.key !== key);
	}

	function classLabel(id: string) {
		return classes.find((item) => item.id === id)?.name ?? id;
	}

	function classImage(id: string) {
		return classes.find((item) => item.id === id)?.image ?? null;
	}

	function updateLevel(key: number, value: string, input: HTMLInputElement) {
		const slot = slots.find((item) => item.key === key);
		if (!slot) return;
		const normalized = normalizeParticipantLevelInput(value);
		slot.level = normalized;
		if (input.value !== normalized) input.value = normalized;
	}

	function handleLevelKeydown(event: KeyboardEvent) {
		if (['e', 'E', '+', '-', '.', ',', ' '].includes(event.key)) event.preventDefault();
	}

	function updateStuff(key: number, value: string) {
		const slot = slots.find((item) => item.key === key);
		if (slot) slot.stuff = value;
	}

	function handleSearch(value: string) {
		search = value.slice(0, 120);
		detailsSeq += 1;
		loadingDungeon = false;
		selectedDungeon = undefined;
		encounterId = '';
		open = true;
		activeIndex = -1;
		achievements = [];
		loadSuggestions(search);
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape') {
			open = false;
			activeIndex = -1;
		} else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			event.preventDefault();
			open = true;
			if (comboOptions.length) {
				const next = activeIndex + (event.key === 'ArrowDown' ? 1 : -1);
				activeIndex = Math.max(0, Math.min(comboOptions.length - 1, next));
				const option = comboOptions[activeIndex];
				if (option) void fetchDungeon(option.id);
				document.getElementById('encounter-option-' + comboOptions[activeIndex].id)?.scrollIntoView({ block: 'nearest' });
			}
		} else if (event.key === 'Enter' && open) {
			event.preventDefault();
			const entry = comboOptions[activeIndex] ?? (comboOptions.length === 1 ? comboOptions[0] : undefined);
			if (entry) void selectEncounter(entry);
		}
	}

	function openSuggestions() {
		open = true;
		activeIndex = -1;
		if (!suggestions.length) loadSuggestions(selectedDungeon ? '' : search, { immediate: true });
	}

	async function restoreDraft() {
		try {
			const stored = localStorage.getItem('dofight-draft');
			if (!stored) return;
			const draft = JSON.parse(stored);
			if (typeof draft.description === 'string') description = draft.description.slice(0, 10000);
			if (Number.isInteger(draft.turns) && draft.turns >= 1 && draft.turns <= 1000) turns = draft.turns;
			if (Number.isInteger(draft.hours) && draft.hours >= 0 && draft.hours <= 23) hours = draft.hours;
			if (Number.isInteger(draft.minutes) && draft.minutes >= 0 && draft.minutes <= 59) minutes = draft.minutes;
			if (Number.isInteger(draft.seconds) && draft.seconds >= 0 && draft.seconds <= 59) seconds = draft.seconds;
			if (Number.isInteger(draft.durationMinutes) && draft.durationMinutes >= 1 && draft.durationMinutes <= 600) {
				hours = Math.floor(draft.durationMinutes / 60);
				minutes = draft.durationMinutes % 60;
				seconds = 0;
			}
			if (typeof draft.videoUrl === 'string') videoUrl = draft.videoUrl.slice(0, 500);
			if (typeof draft.gameVersion === 'string') {
				gameVersion = initialGameVersion(draft.gameVersion);
			}
			const known = new Set(classes.map((item) => item.id));
			const restored: Slot[] = [];
			const addRestored = (classId: unknown, level: unknown, stuff: unknown) => {
				if (typeof classId !== 'string' || !known.has(classId) || restored.length >= 8) return;
				const parsedLevel = Number(level);
				restored.push({
					key: nextKey++,
					classId,
					level: isValidParticipantLevel(parsedLevel) ? String(parsedLevel) : String(PARTICIPANT_LEVEL_MAX),
					stuff: typeof stuff === 'string' ? stuff.slice(0, 2000) : ''
				});
			};
			if (Array.isArray(draft.slots)) {
				for (const slot of draft.slots) addRestored(slot?.classId, slot?.level, slot?.stuff);
			} else if (Array.isArray(draft.team)) {
				for (const id of draft.team) addRestored(id, draft.levels?.[id], draft.stuffs?.[id]);
			}
			slots = restored;
			const draftEntryId = typeof draft.encounterId === 'string' ? draft.encounterId : '';
			const draftTitle = typeof draft.title === 'string' ? draft.title : '';
			const wanted: string[] = Array.isArray(draft.achievements)
				? draft.achievements.filter((id: unknown): id is string => typeof id === 'string')
				: [];
			let details: DungeonDetails | undefined;
			if (draftEntryId) details = await fetchDungeon(draftEntryId);
			if (!details && draftTitle) {
				try {
					const response = await fetch('/api/dungeons?q=' + encodeURIComponent(draftTitle) + '&limit=20');
					if (response.ok) {
						const payload = await response.json() as { dungeons?: DungeonOption[] };
						const match = payload.dungeons?.find((item) => item.title === draftTitle);
						if (match) details = await fetchDungeon(match.id);
					}
				} catch {
					// Recherche du donjon de l'ancien brouillon impossible.
				}
			}
			if (details) {
				selectedDungeon = details;
				encounterId = details.encounter.id;
				search = details.encounter.title;
				const valid = new Set(details.achievements.map((item) => item.id));
				achievements = wanted.filter((id) => valid.has(id));
			} else if (draftEntryId || draftTitle) {
				message = 'Ton ancien brouillon a été restauré. Choisis un combat du catalogue.';
			}
		} catch {
			message = 'Le brouillon local est indisponible.';
		}
	}

	onMount(() => {
		if (!initialDungeons?.length) loadSuggestions('', { immediate: true });
		if (!initial) void restoreDraft();
		mounted = true;
	});

	$effect(() => {
		if (!mounted || initial) return;
		const draft = { encounterId, description, turns, hours, minutes, seconds, videoUrl, gameVersion, slots, achievements };
		try {
			localStorage.setItem('dofight-draft', JSON.stringify(draft));
		} catch {
			// Stockage local indisponible : le brouillon reste en mémoire.
		}
	});
</script>

<form class="publish-form" method="POST" enctype="multipart/form-data" use:enhance={() => {
	saving = true;
	message = '';
	return async ({ result, update }) => {
		saving = false;
		if (result.type === 'error') {
			message = 'L’enregistrement a échoué. Réessaie plus tard.';
			return;
		}
		await update({ reset: false });
	};
}}>
	<section class="panel publish-form">
		<h2>Choisir le donjon</h2>
		<div class="encounter-filters">
			<SearchCombobox inputId="encounter-search" listId="encounter-suggestions" optionPrefix="encounter-option"
				label="Rechercher un donjon" showRequired ariaLabel="Donjons proposés" placeholder="Nom du donjon" maxlength={120}
				value={search} options={comboOptions} total={suggestionTotal} loading={loadingSuggestions}
				{open} {activeIndex} hint={loadingDungeon ? 'Chargement du donjon…' : suggestionsError}
				emptyText="Aucun donjon ne correspond à ta recherche."
				onsearch={handleSearch} onselect={(entry) => void selectEncounter(entry)}
				onoptionhover={(index) => { const option = comboOptions[index]; if (option) void fetchDungeon(option.id); }}
				onfocus={openSuggestions} onblur={() => { open = false; activeIndex = -1; }} onkeydown={handleKeydown} />
		</div>
		<input type="hidden" name="encounterId" value={encounterId} />

		{#if selected}
			<div class="selected-encounter">
				<div><strong>{selected.title}</strong><p>Niveau {selected.level}</p>{#each selectedBosses as boss}<span class="suggestion-boss selected-boss">{#if boss.image}<img src={boss.image} alt="" width="24" height="24" use:hideOnError />{/if}<span>{boss.name}</span></span>{/each}</div>
				<button type="button" class="secondary" onclick={() => { clearSelection(); document.getElementById('encounter-search')?.focus(); }}>Changer</button>
			</div>
		{/if}
	</section>
	<section class="panel publish-form">
		<h2>Détails du combat</h2>
		{#if !data.loggedIn}
			<p class="notice">Connecte-toi pour publier ton combat. <a class="muted-link" href="/connexion">Se connecter</a></p>
		{:else if data.hasPseudo === false}
			<p class="notice">Choisis un pseudo dans <a class="muted-link" href="/compte">Mon compte</a> avant de publier un combat.</p>
		{/if}
		<div class="details-grid">
			<label><span class="label-text">Tours <span class="required" aria-hidden="true">*</span></span><input name="turns" type="number" min="1" max="1000" bind:value={turns} required /></label>
			<div class="time-field">
				<span class="label-text">Temps <span class="required" aria-hidden="true">*</span></span>
				<div class="time-inputs">
					<label><input name="durationHours" type="number" min="0" max="23" bind:value={hours} aria-label="Heures" required /><span>h</span></label>
					<label><input name="durationMinutes" type="number" min="0" max="59" bind:value={minutes} aria-label="Minutes" required /><span>min</span></label>
					<label><input name="durationSeconds" type="number" min="0" max="59" bind:value={seconds} aria-label="Secondes" required /><span>s</span></label>
				</div>
			</div>
			<label><span class="label-text">Version du jeu <span class="required" aria-hidden="true">*</span></span><input name="gameVersion" type="text" bind:value={gameVersion} placeholder={LATEST_GAME_VERSION} pattern={GAME_VERSION_PATTERN} title={`Chiffres et points uniquement, par exemple ${LATEST_GAME_VERSION}`} maxlength={GAME_VERSION_MAX_LENGTH} autocomplete="off" spellcheck="false" required /></label>
			<label><span class="label-text">Lien de la vidéo <span class="required" aria-hidden="true">*</span></span><input name="videoUrl" type="url" bind:value={videoUrl} placeholder="https://www.youtube.com/watch?v=..." maxlength="500" required /></label>
		</div>
		{#if checkingVideo}<p class="field-hint video-check" role="status">Vérification du lien vidéo…</p>{/if}
		{#if duplicateVideo}
			<p class="notice video-warning" role="status">Ce lien vidéo est déjà utilisé par <a class="muted-link" href={'/combats/' + duplicateVideo.id} target="_blank" rel="noreferrer">« {duplicateVideo.title} »</a>. Vérifie que ce n’est pas un doublon.</p>
		{/if}
		<label><span class="label-text">Description <span class="required" aria-hidden="true">*</span></span><textarea name="description" rows="6" bind:value={description} placeholder="Décris ta composition et les étapes du combat." required maxlength="10000"></textarea></label>
		{#if description.trim()}
			<div class="description-preview">
				<p class="field-label">Aperçu de la description</p>
				<div class="markdown-body">{@html descriptionPreview}</div>
			</div>
		{/if}
	</section>
	<section class="panel publish-form">
		<h2>Captures d’écran</h2>
		<p class="field-hint screenshot-help" id="screenshot-help">PNG, JPEG ou WebP, {MAX_SCREENSHOTS_PER_FIGHT} captures maximum. Les images sont compressées automatiquement en WebP pour réduire leur taille en Mo, avec le moins de perte possible. <strong>Une capture de la fenêtre de fin de combat est très recommandée</strong> : elle montre les classes, les niveaux, le temps et le nombre de tours.</p>
		<label><span class="label-text">Ajouter des captures <span class="field-hint">un seul champ, plusieurs fichiers possibles</span></span>
			<input bind:this={screenshotInput} class="screenshot-upload" type="file" name="screenshots" accept="image/png,image/jpeg,image/webp" multiple onchange={handleScreenshotUpload} disabled={screenshotProcessing} aria-describedby="screenshot-help" />
		</label>
		{#if screenshotProcessing}<p class="field-hint screenshot-processing" role="status">Optimisation des captures en cours…</p>{/if}
		{#if screenshotMessage}<p class="notice screenshot-message" role="status">{screenshotMessage}</p>{/if}
		<input type="hidden" name="screenshotManifest" value={screenshotManifest} />
		{#if screenshotItems.length}
			<div>
				<p class="field-label">Captures ({screenshotItems.length}/{MAX_SCREENSHOTS_PER_FIGHT}) <span class="field-hint">dans l’ordre d’affichage — utilise les flèches pour organiser</span></p>
				<ul class="screenshot-edit-list">
					{#each screenshotItems as item, index (item.key)}
						<li class="screenshot-edit-item">
							{#if item.previewUrl}<img src={item.previewUrl} alt="" width="96" height="54" loading="lazy" use:hideOnError />{/if}
							<div class="screenshot-edit-fields">
								<label><span class="label-text">Légende de la capture {index + 1} <span class="field-hint">facultatif</span></span><input class="screenshot-caption" type="text" maxlength="200" value={item.caption} oninput={(event) => updateScreenshotCaption(item.key, event.currentTarget.value)} placeholder={item.existingId ? 'Ex. : composition finale' : item.originalName} /></label>
								<div class="screenshot-item-meta">
									<label class="checkbox-row"><input class="screenshot-end" type="checkbox" checked={item.kind === 'fin_combat'} onchange={() => toggleScreenshotEnd(item.key)} /> Écran de fin de combat</label>
									{#if !item.existingId}<span class="screenshot-size field-hint">{screenshotSizeLabel(item)}</span>{/if}
								</div>
							</div>
							<div class="screenshot-item-actions">
								<button type="button" class="secondary screenshot-move-up" aria-label={`Monter la capture ${index + 1}`} title="Monter" disabled={index === 0} onclick={() => moveScreenshot(item.key, -1)}>↑</button>
								<button type="button" class="secondary screenshot-move-down" aria-label={`Descendre la capture ${index + 1}`} title="Descendre" disabled={index === screenshotItems.length - 1} onclick={() => moveScreenshot(item.key, 1)}>↓</button>
								<button type="button" class="secondary screenshot-remove" aria-label={`Retirer la capture ${index + 1}`} title={item.existingId ? 'Supprimer cette capture' : 'Retirer'} onclick={() => removeScreenshotItem(item.key)}>×</button>
							</div>
						</li>
					{/each}
				</ul>
			</div>
		{/if}
	</section>
	<section class="panel publish-form">
		<h2>Composition et stuff</h2>
		<div>
			<p class="field-label">Composition <span class="required" aria-hidden="true">*</span> <span class="field-hint">{slots.length}/8 personnages</span></p>
			<div class="choice-grid">
				{#each classes as option}
					<button type="button" class="choice-chip"
						disabled={slots.length >= 8}
						aria-label={'Ajouter ' + option.name}
						onclick={() => addSlot(option.id)}>
						{#if option.image}<img class="class-icon" src={option.image} alt="" width="22" height="22" loading="lazy" use:hideOnError />{/if}
						{option.name}
					</button>
				{/each}
			</div>
			{#each slots as slot (slot.key)}
				{@const levelValid = isValidParticipantLevel(Number(slot.level))}
				<div class="participant-row">
					<input type="hidden" name="team" value={slot.classId} />
					<span class="participant-identity">
						{#if classImage(slot.classId)}<img class="class-icon" src={classImage(slot.classId)} alt="" width="30" height="30" use:hideOnError />{/if}
						<strong>{classLabel(slot.classId)}</strong>
					</span>
					<div class="level-field">
						<label><span class="label-text">Niveau <span class="required" aria-hidden="true">*</span></span><input name="level" type="number" min={PARTICIPANT_LEVEL_MIN} max={PARTICIPANT_LEVEL_MAX} step="1" inputmode="numeric" placeholder={`${PARTICIPANT_LEVEL_MIN} à ${PARTICIPANT_LEVEL_MAX}`} value={slot.level} aria-invalid={levelValid ? undefined : 'true'} aria-describedby={levelValid ? undefined : `level-error-${slot.key}`} onkeydown={handleLevelKeydown} oninput={(event) => updateLevel(slot.key, event.currentTarget.value, event.currentTarget)} required /></label>
						{#if !levelValid}<span class="field-hint level-error" id={`level-error-${slot.key}`} role="alert">Entre {PARTICIPANT_LEVEL_MIN} et {PARTICIPANT_LEVEL_MAX}</span>{/if}
					</div>
					<label><span class="label-text">Stuff recommandé</span><input name="stuff" type="text" value={slot.stuff} oninput={(event) => updateStuff(slot.key, event.currentTarget.value)} maxlength="2000" placeholder="Équipements, stats ou seuils importants" /></label>
					<button type="button" class="secondary remove-slot" aria-label={'Retirer ' + classLabel(slot.classId)} title="Retirer ce personnage" onclick={() => removeSlot(slot.key)}>×</button>
				</div>
			{/each}
		</div>
		{#if encounterAchievements.length}
			<div>
				<p class="field-label">Succès obtenus <span class="field-hint">facultatif</span></p>
				<div class="achievement-list">
					{#each encounterAchievements as achievement}
						<label><input type="checkbox" value={achievement.id} bind:group={achievements} />{#if achievement.image}<img class="achievement-icon" src={achievement.image} alt="" width="24" height="24" loading="lazy" use:hideOnError />{/if}{achievement.name}</label>
					{/each}
				</div>
				{#each achievements as achievementId}<input type="hidden" name="achievements" value={achievementId} />{/each}
			</div>
		{/if}
		<button class="button" type="submit" disabled={!selected || loadingDungeon || checkingVideo || screenshotProcessing || !description.trim() || !gameVersion.trim() || !videoUrl.trim() || !slots.length || !levelsValid || !data.loggedIn || data.hasPseudo === false || saving}>{saving ? savingLabel : submitLabel}</button>
		{#if message || formMessage}<p role="status">{message || formMessage}</p>{/if}
	</section>
</form>
