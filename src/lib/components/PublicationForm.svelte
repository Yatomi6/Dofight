<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import { normalize, type Boss, type Encounter } from '#lib/catalogue.js';

	type ClassOption = { id: string; name: string; image: string | null };
	type AchievementOption = { id: string; encounter_id: string; name: string; image?: string | null };
	type Slot = { key: number; classId: string; level: number; stuff: string };
	type InitialPublication = {
		encounterId: string;
		description: string;
		turns: number;
		durationSeconds: number;
		videoUrl: string;
		participants: { class_id: string; level: number; stuff: string | null }[];
		achievements: string[];
	};
	type Props = {
		data: {
			encounters: Encounter[];
			bosses: Boss[];
			classes: ClassOption[];
			achievements: AchievementOption[];
			loggedIn: boolean;
			hasPseudo?: boolean;
		};
		initial?: InitialPublication;
		submitLabel?: string;
		savingLabel?: string;
		formMessage?: string;
	};

	let { data, initial, submitLabel = 'Publier le combat', savingLabel = 'Publication...', formMessage }: Props = $props();
	let nextKey = 1;
	const setup = untrack(() => {
		const source = initial;
		const encounter = source ? data.encounters.find((item) => item.id === source.encounterId) : undefined;
		const durationSeconds = source?.durationSeconds ?? 300;
		const slots: Slot[] = source
			? source.participants.map((participant) => ({
				key: nextKey++,
				classId: participant.class_id,
				level: participant.level,
				stuff: participant.stuff ?? ''
			}))
			: [];
		return {
			encounterId: source?.encounterId ?? '',
			description: source?.description ?? '',
			turns: source?.turns ?? 8,
			durationSeconds,
			videoUrl: source?.videoUrl ?? '',
			slots,
			achievements: source ? [...source.achievements] : [],
			search: encounter?.title ?? ''
		};
	});
	let encounterId = $state(setup.encounterId);
	let description = $state(setup.description);
	let turns = $state(setup.turns);
	let hours = $state(Math.floor(setup.durationSeconds / 3600));
	let minutes = $state(Math.floor((setup.durationSeconds % 3600) / 60));
	let seconds = $state(setup.durationSeconds % 60);
	let videoUrl = $state(setup.videoUrl);
	let slots = $state<Slot[]>(setup.slots);
	let achievements = $state<string[]>(setup.achievements);
	let search = $state(setup.search);
	let message = $state('');
	let saving = $state(false);
	let mounted = $state(false);
	let classes = $derived(data.classes as ClassOption[]);
	let allAchievements = $derived(data.achievements as AchievementOption[]);
	let selected = $derived(data.encounters.find((item) => item.id === encounterId));
	let bossesByEncounter = $derived.by(() => {
		const map = new Map<string, Boss[]>();
		for (const boss of data.bosses) {
			const list = map.get(boss.encounter_id);
			if (list) list.push(boss);
			else map.set(boss.encounter_id, [boss]);
		}
		return map;
	});
	let selectedBosses = $derived(selected ? bossesByEncounter.get(selected.id) ?? [] : []);
	let encounterAchievements = $derived(selected ? allAchievements.filter((item) => item.encounter_id === selected.id) : []);
	let results = $derived(data.encounters.filter((item) => {
		const query = normalize(selected ? '' : search.trim());
		if (!query) return true;
		if (normalize(item.title).includes(query)) return true;
		return (bossesByEncounter.get(item.id) ?? []).some((boss) => normalize(boss.name).includes(query));
	}));
	let open = $state(false);
	let activeIndex = $state(-1);
	let visibleResults = $derived(results.slice(0, 60));

	function selectEncounter(entry: Encounter) {
		encounterId = entry.id;
		search = entry.title;
		open = false;
		activeIndex = -1;
		achievements = [];
	}

	function clearSelection() {
		encounterId = '';
		search = '';
		open = true;
		activeIndex = -1;
		achievements = [];
	}

	function addSlot(classId: string) {
		if (slots.length >= 8) return;
		slots = [...slots, { key: nextKey++, classId, level: 200, stuff: '' }];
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

	function updateLevel(key: number, value: string) {
		const slot = slots.find((item) => item.key === key);
		if (slot) slot.level = Number(value);
	}

	function updateStuff(key: number, value: string) {
		const slot = slots.find((item) => item.key === key);
		if (slot) slot.stuff = value;
	}

	function handleSearch(event: Event & { currentTarget: HTMLInputElement }) {
		search = event.currentTarget.value;
		encounterId = '';
		open = true;
		activeIndex = -1;
		achievements = [];
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape') {
			open = false;
			activeIndex = -1;
		} else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			event.preventDefault();
			open = true;
			if (visibleResults.length) {
				const next = activeIndex + (event.key === 'ArrowDown' ? 1 : -1);
				activeIndex = Math.max(0, Math.min(visibleResults.length - 1, next));
				document.getElementById('encounter-option-' + visibleResults[activeIndex].id)?.scrollIntoView({ block: 'nearest' });
			}
		} else if (event.key === 'Enter' && open) {
			event.preventDefault();
			const entry = visibleResults[activeIndex] ?? (visibleResults.length === 1 ? visibleResults[0] : undefined);
			if (entry) selectEncounter(entry);
		}
	}

	function restoreDraft() {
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
			const known = new Set(classes.map((item) => item.id));
			const restored: Slot[] = [];
			const addRestored = (classId: unknown, level: unknown, stuff: unknown) => {
				if (typeof classId !== 'string' || !known.has(classId) || restored.length >= 8) return;
				const parsedLevel = Number(level);
				restored.push({
					key: nextKey++,
					classId,
					level: Number.isInteger(parsedLevel) && parsedLevel >= 1 && parsedLevel <= 200 ? parsedLevel : 200,
					stuff: typeof stuff === 'string' ? stuff.slice(0, 2000) : ''
				});
			};
			if (Array.isArray(draft.slots)) {
				for (const slot of draft.slots) addRestored(slot?.classId, slot?.level, slot?.stuff);
			} else if (Array.isArray(draft.team)) {
				for (const id of draft.team) addRestored(id, draft.levels?.[id], draft.stuffs?.[id]);
			}
			slots = restored;
			// Les anciens brouillons utilisaient un titre libre. Préserver le texte et réconcilier le combat si possible.
			const entry = data.encounters.find((item) => item.id === draft.encounterId) ??
				data.encounters.find((item) => item.title === draft.title && item.kind === draft.kind);
			if (entry) {
				selectEncounter(entry);
				if (Array.isArray(draft.achievements)) {
					const valid = allAchievements.filter((item) => item.encounter_id === entry.id).map((item) => item.id);
					achievements = draft.achievements.filter((id: unknown) => typeof id === 'string' && valid.includes(id));
				}
			} else if (draft.encounterId || draft.title) message = 'Ton ancien brouillon a été restauré. Choisis un combat du catalogue.';
		} catch {
			message = 'Le brouillon local est indisponible.';
		}
	}

	onMount(() => {
		if (!initial) restoreDraft();
		mounted = true;
	});

	$effect(() => {
		if (!mounted || initial) return;
		const draft = { encounterId, description, turns, hours, minutes, seconds, videoUrl, slots, achievements };
		try {
			localStorage.setItem('dofight-draft', JSON.stringify(draft));
		} catch {
			// Stockage local indisponible : le brouillon reste en mémoire.
		}
	});
</script>

<form class="publish-form" method="POST" use:enhance={() => {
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
		{#if data.encounters.length > 0 && data.encounters.every(item => item.is_demo)}
			<p class="notice">Le catalogue contient actuellement des combats de démonstration.</p>
		{/if}
		<div class="encounter-filters">
			<div class="encounter-search">
				<label for="encounter-search"><span class="label-text">Rechercher un donjon <span class="required" aria-hidden="true">*</span></span></label>
				<input id="encounter-search" type="text" role="combobox" aria-autocomplete="list"
					aria-expanded={open} aria-controls={open ? 'encounter-suggestions' : undefined}
					aria-activedescendant={open && activeIndex >= 0 ? 'encounter-option-' + visibleResults[activeIndex]?.id : undefined}
					autocomplete="off" value={search} oninput={handleSearch}
					onfocus={() => { open = true; activeIndex = -1; }}
					onblur={() => { open = false; activeIndex = -1; }}
					onkeydown={handleKeydown}
					placeholder="Nom du donjon" />
				{#if open}
					<div class="encounter-suggestions">
						<div class="suggestion-count" role="status">{results.length} résultat{results.length === 1 ? '' : 's'}{results.length > visibleResults.length ? ' · Affine ta recherche pour voir les autres' : ''}</div>
						<div id="encounter-suggestions" role="listbox" aria-label="Combats proposés">
							{#each visibleResults as entry, index (entry.id)}
								<button type="button" role="option" id={'encounter-option-' + entry.id}
									aria-selected={entry.id === encounterId} tabindex="-1"
									class:highlighted={index === activeIndex} onpointerdown={(event) => event.preventDefault()}
									onclick={() => selectEncounter(entry)}>
									<span class="suggestion-main">
										<strong>{entry.title}</strong>
										{#each bossesByEncounter.get(entry.id) ?? [] as boss}
											<span class="suggestion-boss">
												{#if boss.image}<img src={boss.image} alt="" width="24" height="24" loading="lazy" />{/if}
												<small>{boss.name}</small>
											</span>
										{:else}<small>Donjon{entry.is_demo ? ' · Démo' : ''}</small>{/each}
									</span>
									<span class="suggestion-level">Niv. {entry.level}</span>
								</button>
							{:else}<p class="empty-suggestion">Aucun donjon ne correspond à ta recherche.</p>{/each}
						</div>
					</div>
				{/if}
			</div>
		</div>
		<input type="hidden" name="encounterId" value={encounterId} />

		{#if selected}
			<div class="selected-encounter">
				<div><strong>{selected.title}</strong><p>Niveau {selected.level}{selected.is_demo ? ' · Démonstration' : ''}</p>{#each selectedBosses as boss}<span class="suggestion-boss selected-boss">{#if boss.image}<img src={boss.image} alt="" width="24" height="24" />{/if}<span>{boss.name}</span></span>{/each}</div>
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
			<label><span class="label-text">Lien de la vidéo <span class="required" aria-hidden="true">*</span></span><input name="videoUrl" type="url" bind:value={videoUrl} placeholder="https://www.youtube.com/watch?v=..." maxlength="500" required /></label>
		</div>
		<label><span class="label-text">Description <span class="required" aria-hidden="true">*</span></span><textarea name="description" rows="4" bind:value={description} placeholder="Décris ta composition et les étapes du combat." required maxlength="10000"></textarea></label>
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
						{#if option.image}<img class="class-icon" src={option.image} alt="" width="22" height="22" loading="lazy" />{/if}
						{option.name}
					</button>
				{/each}
			</div>
			{#each slots as slot (slot.key)}
				<div class="participant-row">
					<input type="hidden" name="team" value={slot.classId} />
					<span class="participant-identity">
						{#if classImage(slot.classId)}<img class="class-icon" src={classImage(slot.classId)} alt="" width="30" height="30" />{/if}
						<strong>{classLabel(slot.classId)}</strong>
					</span>
					<label><span class="label-text">Niveau <span class="required" aria-hidden="true">*</span></span><input name="level" type="number" min="1" max="200" value={slot.level} oninput={(event) => updateLevel(slot.key, event.currentTarget.value)} required /></label>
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
						<label><input type="checkbox" value={achievement.id} bind:group={achievements} />{#if achievement.image}<img class="achievement-icon" src={achievement.image} alt="" width="24" height="24" loading="lazy" />{/if}{achievement.name}</label>
					{/each}
				</div>
				{#each achievements as achievementId}<input type="hidden" name="achievements" value={achievementId} />{/each}
			</div>
		{/if}
		<button class="button" type="submit" disabled={!selected || !description.trim() || !videoUrl.trim() || !slots.length || !data.loggedIn || data.hasPseudo === false || saving}>{saving ? savingLabel : submitLabel}</button>
		{#if message || formMessage}<p role="status">{message || formMessage}</p>{/if}
	</section>
</form>
