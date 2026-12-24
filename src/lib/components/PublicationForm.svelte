<script lang="ts">
	import { SCREENSHOT_MAX_TOTAL_BYTES } from '#lib/imageCompression.js';
	import GameIcon from '#lib/components/GameIcon.svelte';
	import { onDestroy, onMount, untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import SearchCombobox from '#lib/components/SearchCombobox.svelte';
	import ScreenshotManager from '#lib/components/ScreenshotManager.svelte';
	import { hideOnError } from '#lib/actions.js';
	import { GAME_VERSION_MAX_LENGTH, GAME_VERSION_PATTERN, initialGameVersion, isValidParticipantLevel, LATEST_GAME_VERSION, normalize, normalizeParticipantLevelInput, PARTICIPANT_LEVEL_MAX, PARTICIPANT_LEVEL_MIN, type ClassOption, type DungeonDetails, type DungeonOption } from '#lib/catalogue.js';
	import type { FightScreenshot } from '#lib/community.js';
	import { debounce } from '#lib/debounce.js';
	import { renderMarkdown } from '#lib/markdown.js';
	import { loginHref } from '#lib/navigation.js';
	import { draftKey, draftSession, readOwnedDraft, parseStoredDraft, serializeDraft } from '#lib/publicationDraft.js';
	import { createSearchCache } from '#lib/searchCache.js';

	type Slot = { key: number; classId: string; level: string; stuff: string };

	type InitialPublication = {
		id?: string;
		revision?: string;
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
	let screenshotProcessing = $state(false);
	let descriptionPreview = $derived(renderMarkdown(description));
	let search = $state(setup.search);
	let message = $state('');
	let loginUrl = $derived(loginHref(page.url.pathname, page.url.search));
	let saving = $state(false);
	let retry = $state(false);
	let sending = $state(0);
	let mounted = $state(false);
	let skipDraftSave = false;
	let restoredDraftEncounterId = '';
	let restoredDraftAchievements: string[] = [];
	let suggestions = $state<DungeonOption[]>([]);
	let suggestionTotal = $state(0);
	let loadingSuggestions = $state(false);
	let suggestionsError = $state('');
	let loadingDungeon = $state(false);
	let open = $state(false);
	let activeIndex = $state(-1);
	const suggestionsDebounced = debounce((run: () => Promise<void>) => {
		void run();
	}, 40);
	const prefetchDebounced = debounce((id: string) => {
		void fetchDungeon(id);
	}, 140);
	let suggestionController: AbortController | undefined;
	let suggestionSeq = 0;
	let detailsSeq = 0;
	const suggestionCache = createSearchCache<{ dungeons: DungeonOption[]; total: number }>(40, 60_000);
	const detailsCache = createSearchCache<DungeonDetails>(60, 60_000);
	const detailsRequests = new Map<string, Promise<DungeonDetails | undefined>>();
	const initialDetails = untrack(() => initialDungeon);
	if (initialDetails) detailsCache.set(initialDetails.encounter.id, initialDetails);
	const indexedDungeons = $derived(
		(initialDungeons ?? []).map((dungeon) => ({
			dungeon,
			title: normalize(dungeon.title),
			bosses: dungeon.bosses.map((boss) => normalize(boss.name))
		}))
	);
	let duplicateVideo = $state<{ id: string; title: string } | null>(null);
	let checkingVideo = $state(false);
	let videoCheckSeq = 0;
	let classes = $derived(data.classes as ClassOption[]);
	let selected = $derived(selectedDungeon?.encounter);
	let selectedBosses = $derived(selectedDungeon?.bosses ?? []);
	let encounterAchievements = $derived(selectedDungeon?.achievements ?? []);
	let comboOptions = $derived(suggestions);

	onDestroy(() => {
		suggestionsDebounced.cancel();
		prefetchDebounced.cancel();
		suggestionController?.abort();
	});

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
				const payload = (await response.json()) as {
					duplicate?: boolean;
					fight?: { id: string; title: string } | null;
				};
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
		const matches = needle ? indexedDungeons.filter((entry) => entry.title.includes(needle) || entry.bosses.some((name) => name.includes(needle))) : indexedDungeons;
		return { dungeons: matches.slice(0, 20).map((entry) => entry.dungeon), total: matches.length };
	}

	function scheduleDetailsPrefetch(id: string | undefined) {
		prefetchDebounced.cancel();
		if (!id || detailsCache.get(id)) return;
		prefetchDebounced(id);
	}

	function applySuggestions(result: { dungeons: DungeonOption[]; total: number }) {
		suggestions = result.dungeons;
		suggestionTotal = result.total;
		scheduleDetailsPrefetch(result.dungeons[0]?.id);
	}

	function loadSuggestions(query: string, options: { immediate?: boolean } = {}) {
		suggestionsDebounced.cancel();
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
				const response = await fetch('/api/dungeons?q=' + encodeURIComponent(safeQuery) + '&limit=20', {
					signal: controller.signal
				});
				if (!response.ok) throw new Error();
				const payload = (await response.json()) as { dungeons?: DungeonOption[]; total?: number };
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
		else suggestionsDebounced(run);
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
				const details = (await response.json()) as DungeonDetails;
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
		skipDraftSave = false;
		const restoredAchievements = restoredDraftEncounterId === entry.id ? restoredDraftAchievements : [];
		restoredDraftEncounterId = '';
		restoredDraftAchievements = [];
		encounterId = entry.id;
		search = cached?.encounter.title ?? entry.title;
		open = false;
		activeIndex = -1;
		achievements = [];
		message = '';
		if (cached) {
			selectedDungeon = cached;
			encounterId = cached.encounter.id;
			const valid = new Set(cached.achievements.map((item) => item.id));
			achievements = restoredAchievements.filter((id) => valid.has(id));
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
			const valid = new Set(details.achievements.map((item) => item.id));
			achievements = restoredAchievements.filter((id) => valid.has(id));
		} else {
			encounterId = '';
			message = 'Impossible de charger ce donjon. Réessaie.';
		}
		loadingDungeon = false;
	}

	function clearSelection() {
		skipDraftSave = false;
		restoredDraftEncounterId = '';
		restoredDraftAchievements = [];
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
		skipDraftSave = false;
		restoredDraftEncounterId = '';
		restoredDraftAchievements = [];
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

	const owner = untrack(() => page.data.user?.id ?? '');
	let requestId = $state('');
	function abandon() {
		skipDraftSave = true;
		try {
			localStorage.removeItem(draftKey(owner));
		} catch {
			/* Stockage désactivé. */
		}
		window.location.reload();
	}
	async function restoreDraft() {
		try {
			const draft = parseStoredDraft(readOwnedDraft(localStorage, owner), classes);
			if (!draft) return;
			description = draft.description;
			turns = draft.turns;
			hours = draft.hours;
			minutes = draft.minutes;
			seconds = draft.seconds;
			videoUrl = draft.videoUrl;
			gameVersion = draft.gameVersion;
			slots = draft.slots.map((slot) => ({ key: nextKey++, ...slot }));
			const wanted = draft.achievements;
			let details: DungeonDetails | undefined;
			if (draft.encounterId) details = await fetchDungeon(draft.encounterId);
			if (!details && draft.title) {
				try {
					const response = await fetch('/api/dungeons?q=' + encodeURIComponent(draft.title) + '&limit=20');
					if (response.ok) {
						const payload = (await response.json()) as { dungeons?: DungeonOption[] };
						const match = payload.dungeons?.find((item) => item.title === draft.title);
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
				skipDraftSave = false;
			} else if (draft.encounterId || draft.title) {
				// Ne pas écraser le brouillon stocké tant que le donjon n’est pas rechargé ou rechoisi.
				skipDraftSave = true;
				restoredDraftEncounterId = draft.encounterId;
				restoredDraftAchievements = wanted;
				message = 'Ton ancien brouillon a été restauré. Choisis un combat du catalogue.';
			}
		} catch {
			message = 'Le brouillon local est indisponible.';
		}
	}

	onMount(() => {
		requestId = crypto.randomUUID();
		function changed(event: StorageEvent) {
			if (event.key === draftSession && event.newValue !== owner) {
				skipDraftSave = true;
				window.location.reload();
			}
		}
		window.addEventListener('storage', changed);
		let cancelled = false;
		if (!initialDungeons?.length) loadSuggestions('', { immediate: true });
		const restore = initial ? Promise.resolve() : restoreDraft();
		void restore.finally(() => {
			if (!cancelled) mounted = true;
		});
		return () => {
			window.removeEventListener('storage', changed);
			cancelled = true;
		};
	});

	$effect(() => {
		if (!mounted || initial || skipDraftSave || !owner) return;
		try {
			if (localStorage.getItem(draftSession) !== owner) return;
			if (!encounterId && !description && !videoUrl && !slots.length) {
				localStorage.removeItem(draftKey(owner));
				return;
			}
			const payload = serializeDraft({ encounterId, description, turns, hours, minutes, seconds, videoUrl, gameVersion, slots, achievements });
			if (readOwnedDraft(localStorage, owner) !== payload) localStorage.setItem(draftKey(owner), JSON.stringify({ expires: Date.now() + 7 * 86400000, payload }));
		} catch {
			// Stockage local indisponible : le brouillon reste en mémoire.
		}
	});
</script>

<form
	class="publish-form publication-form"
	method="POST"
	enctype="multipart/form-data"
	use:enhance={({ cancel, formData }) => {
		if (saving) {
			cancel();
			return;
		}
		if (Number(formData.getAll('screenshots').reduce<number>((n, f) => n + (typeof f === 'string' ? 0 : f.size), 0)) > SCREENSHOT_MAX_TOTAL_BYTES) {
			cancel();
			message = 'Réduis les captures à 3,5 Mo au total puis réessaie.';
			return;
		}
		sending = formData.getAll('screenshots').filter((file) => typeof file !== 'string' && file.size > 0).length;
		saving = true;
		retry = false;
		message = '';
		return async ({ result, update }) => {
			saving = false;
			retry = result.type === 'error' || (result.type === 'failure' && typeof result.data?.message === 'string' && result.data.message.includes('non envoyée'));
			if (result.type === 'redirect' && new URL(result.location, page.url.href).pathname === '/connexion') {
				message = 'Ta session a expiré. Reconnecte-toi dans un autre onglet et réessaie.';
				retry = true;
				return;
			}
			if (result.type === 'error') {
				const status = result.status ?? (result.error as { status?: number } | undefined)?.status;
				message = status === 413 ? 'Envoi trop volumineux. Réduis les captures puis réessaie.' : status === 429 ? 'Trop de tentatives. Réessaie dans une minute.' : 'Enregistrement non confirmé. Si l’envoi est trop volumineux, réduis les captures puis réessaie sans quitter la page.';
				return;
			}
			if (!initial && (result.type === 'success' || result.type === 'redirect')) {
				skipDraftSave = true;
				try {
					localStorage.removeItem(draftKey(owner));
				} catch {
					// Stockage local indisponible : aucun brouillon à effacer.
				}
			}
			await update({ reset: false });
		};
	}}
>
	<input type="hidden" name="requestId" value={requestId} />
	<input type="hidden" name="revision" value={initial?.revision ?? ''} />
	<input type="hidden" name="owner" value={owner} />
	<section class="panel publish-form">
		<h2><GameIcon name="key" size={28} />Choisir le donjon</h2>
		<div class="encounter-filters">
			<SearchCombobox
				inputId="encounter-search"
				listId="encounter-suggestions"
				optionPrefix="encounter-option"
				label="Rechercher un donjon"
				showRequired
				ariaLabel="Donjons proposés"
				placeholder="Nom du donjon"
				maxlength={120}
				value={search}
				options={comboOptions}
				total={suggestionTotal}
				loading={loadingSuggestions}
				{open}
				{activeIndex}
				hint={loadingDungeon ? 'Chargement du donjon…' : suggestionsError}
				emptyText="Aucun donjon ne correspond à ta recherche."
				onsearch={handleSearch}
				onselect={(entry) => void selectEncounter(entry)}
				onoptionhover={(index) => {
					const option = comboOptions[index];
					if (option) void fetchDungeon(option.id);
				}}
				onfocus={openSuggestions}
				onblur={() => {
					open = false;
					activeIndex = -1;
				}}
				onkeydown={handleKeydown}
			/>
		</div>
		<input type="hidden" name="encounterId" value={encounterId} />

		{#if selected}
			<div class="selected-encounter">
				<div>
					<strong>{selected.title}</strong>
					<p>Niveau {selected.level}</p>
					{#each selectedBosses as boss (boss.name)}<span class="suggestion-boss selected-boss">
							{#if boss.image}<img src={boss.image} alt="" width="24" height="24" use:hideOnError />{/if}<span>
								{boss.name}
							</span>
						</span>{/each}
				</div>
				<button
					type="button"
					class="secondary"
					onclick={() => {
						clearSelection();
						document.getElementById('encounter-search')?.focus();
					}}
				>
					Changer
				</button>
			</div>
		{/if}
	</section>
	<section class="panel publish-form">
		<h2><GameIcon name="sword" size={28} />Détails du combat</h2>
		{#if !data.loggedIn}
			<p class="notice">
				Connecte-toi pour publier ton combat. <a class="muted-link" href={loginUrl}>Se connecter</a>
			</p>
		{:else if data.hasPseudo === false}
			<p class="notice">
				Choisis un pseudo dans <a class="muted-link" href="/compte">Mon compte</a> avant de publier un combat.
			</p>
		{/if}
		<div class="details-grid">
			<label>
				<span class="label-text">Tours <span class="required" aria-hidden="true">*</span></span><input name="turns" type="number" min="1" max="1000" bind:value={turns} required />
			</label>
			<div class="time-field">
				<span class="label-text">Temps <span class="required" aria-hidden="true">*</span></span>
				<div class="time-inputs">
					<label>
						<input name="durationHours" type="number" min="0" max="23" bind:value={hours} aria-label="Heures" required /><span>h</span>
					</label>
					<label>
						<input name="durationMinutes" type="number" min="0" max="59" bind:value={minutes} aria-label="Minutes" required /><span>min</span>
					</label>
					<label>
						<input name="durationSeconds" type="number" min="0" max="59" bind:value={seconds} aria-label="Secondes" required /><span>s</span>
					</label>
				</div>
			</div>
			<label>
				<span class="label-text">Version du jeu <span class="required" aria-hidden="true">*</span></span><input name="gameVersion" type="text" bind:value={gameVersion} placeholder={LATEST_GAME_VERSION} pattern={GAME_VERSION_PATTERN} title={`Chiffres et points uniquement, par exemple ${LATEST_GAME_VERSION}`} maxlength={GAME_VERSION_MAX_LENGTH} autocomplete="off" spellcheck="false" required />
			</label>
			<label>
				<span class="label-text">Lien de la vidéo <span class="required" aria-hidden="true">*</span></span><input name="videoUrl" type="url" bind:value={videoUrl} placeholder="https://www.youtube.com/watch?v=..." maxlength="500" required />
			</label>
		</div>
		{#if checkingVideo}<p class="field-hint video-check" role="status">Vérification du lien vidéo…</p>{/if}
		{#if duplicateVideo}
			<p class="notice video-warning" role="status">
				Ce lien vidéo est déjà utilisé par <a class="muted-link" href={'/combats/' + duplicateVideo.id} target="_blank" rel="noreferrer">
					« {duplicateVideo.title} »
				</a>. Vérifie que ce n’est pas un doublon.
			</p>
		{/if}
		<label>
			<span class="label-text">Description <span class="required" aria-hidden="true">*</span></span><textarea name="description" rows="6" bind:value={description} placeholder="Décris ta composition et les étapes du combat." required maxlength="10000"></textarea>
		</label>
		{#if description.trim()}
			<div class="description-preview">
				<p class="field-label">Aperçu de la description</p>
				<div class="markdown-body">{@html descriptionPreview}</div>
			</div>
		{/if}
	</section>
	<ScreenshotManager {initialScreenshots} bind:processing={screenshotProcessing} />
	<section class="panel publish-form">
		<h2>Composition et stuff</h2>
		<div>
			<p class="field-label">
				Composition <span class="required" aria-hidden="true">*</span>
				<span class="field-hint">{slots.length}/8 personnages</span>
			</p>
			<div class="choice-grid">
				{#each classes as option (option.id)}
					<button type="button" class="choice-chip" disabled={slots.length >= 8} aria-label={'Ajouter ' + option.name} onclick={() => addSlot(option.id)}>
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
						<label>
							<span class="label-text">Niveau <span class="required" aria-hidden="true">*</span></span><input
								name="level"
								type="number"
								min={PARTICIPANT_LEVEL_MIN}
								max={PARTICIPANT_LEVEL_MAX}
								step="1"
								inputmode="numeric"
								placeholder={`${PARTICIPANT_LEVEL_MIN} à ${PARTICIPANT_LEVEL_MAX}`}
								value={slot.level}
								aria-invalid={levelValid ? undefined : 'true'}
								aria-describedby={levelValid ? undefined : `level-error-${slot.key}`}
								onkeydown={handleLevelKeydown}
								oninput={(event) => updateLevel(slot.key, event.currentTarget.value, event.currentTarget)}
								required
							/>
						</label>
						{#if !levelValid}<span class="field-hint level-error" id={`level-error-${slot.key}`} role="alert">
								Entre {PARTICIPANT_LEVEL_MIN} et {PARTICIPANT_LEVEL_MAX}
							</span>{/if}
					</div>
					<label>
						<span class="label-text">Stuff recommandé</span><input name="stuff" type="text" value={slot.stuff} oninput={(event) => updateStuff(slot.key, event.currentTarget.value)} maxlength="2000" placeholder="Équipements, stats ou seuils importants" />
					</label>
					<button type="button" class="secondary remove-slot" aria-label={'Retirer ' + classLabel(slot.classId)} title="Retirer ce personnage" onclick={() => removeSlot(slot.key)}> × </button>
				</div>
			{/each}
		</div>
		{#if encounterAchievements.length}
			<div>
				<p class="field-label">Succès obtenus <span class="field-hint">facultatif</span></p>
				<div class="achievement-list">
					{#each encounterAchievements as achievement (achievement.id)}
						<label>
							<input type="checkbox" value={achievement.id} bind:group={achievements} />{#if achievement.image}<img class="achievement-icon" src={achievement.image} alt="" width="24" height="24" loading="lazy" use:hideOnError />{/if}{achievement.name}
						</label>
					{/each}
				</div>
				{#each achievements as achievementId (achievementId)}<input type="hidden" name="achievements" value={achievementId} />{/each}
			</div>
		{/if}
		<button class="button" type="submit" disabled={!selected || loadingDungeon || checkingVideo || screenshotProcessing || !description.trim() || !gameVersion.trim() || !videoUrl.trim() || !slots.length || !levelsValid || !data.loggedIn || data.hasPseudo === false || saving}>
			{saving ? savingLabel : retry ? 'Réessayer l’enregistrement' : submitLabel}
		</button>
		{#if saving}<progress aria-label="Enregistrement en cours"></progress><span role="status">{sending ? 'Envoi et vérification des captures (' + sending + ')…' : 'Enregistrement du combat…'}</span>{:else if !initial && owner}<button type="button" class="secondary" onclick={abandon}>Abandonner le brouillon</button>{/if}
		{#if message || formMessage}<p role="status">{message || formMessage}</p>{/if}
	</section>
</form>
