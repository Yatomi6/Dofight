<script lang="ts">
	import { onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import { fightKinds, normalize, type Encounter } from '#lib/catalogue.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let encounterId = $state('');
	let description = $state('');
	let search = $state('');
	let kind = $state('');
	let message = $state('');
	let saving = $state(false);
	let selected = $derived(data.encounters.find((item) => item.id === encounterId));
	let results = $derived(data.encounters.filter((item) =>
		(!kind || item.kind === kind) && normalize(item.title).includes(normalize(selected ? '' : search.trim()))
	));
	let open = $state(false);
	let activeIndex = $state(-1);
	let visibleResults = $derived(results.slice(0, 60));

	function selectEncounter(entry: Encounter) {
		encounterId = entry.id;
		search = entry.title;
		open = false;
		activeIndex = -1;
	}

	function clearSelection() {
		encounterId = '';
		search = '';
		open = true;
		activeIndex = -1;
	}

	function handleSearch(event: Event & { currentTarget: HTMLInputElement }) {
		search = event.currentTarget.value;
		encounterId = '';
		open = true;
		activeIndex = -1;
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
			// Les anciens brouillons utilisaient un titre libre. Préserver le texte et réconcilier le combat si possible.
			const entry = data.encounters.find((item) => item.id === draft.encounterId) ??
				data.encounters.find((item) => item.title === draft.title && item.kind === draft.kind);
			if (entry) selectEncounter(entry);
			else if (draft.encounterId || draft.title) message = 'Ton ancien brouillon a été restauré. Choisis un combat du catalogue.';
		} catch {
			message = 'Le brouillon local est indisponible.';
		}
	}
	onMount(restoreDraft);

</script>

<svelte:head><title>Publier un combat — Dofight</title></svelte:head>
<div class="page-heading">
	<a class="muted-link" href="/">← Accueil</a>
	<h1>Partager un combat</h1>
	<p>Choisis un combat dans le catalogue, puis prépare ta stratégie. Ton brouillon est enregistré sur cet appareil.</p>
</div>

<form class="publish-form" method="POST" use:enhance={() => {
	saving = true;
	message = '';
	return async ({ result, update }) => {
		saving = false;
		if (result.type === 'success' && result.data?.draft) {
			try {
				localStorage.setItem('dofight-draft', JSON.stringify(result.data.draft));
				message = 'Brouillon enregistré sur cet appareil.';
			} catch {
				message = 'Impossible d’enregistrer le brouillon sur cet appareil.';
			}
		}
		await update({ reset: false });
	};
}}>
	<section class="panel publish-form">
		<div><h2>Choisir le combat</h2><p>{data.encounters.length} combat{data.encounters.length === 1 ? '' : 's'} dans le catalogue. Références fournies par <a class="muted-link" href="https://api.dofindex.com/" target="_blank" rel="noreferrer">Dofindex</a>.</p></div>
		{#if data.encounters.length > 0 && data.encounters.every(item => item.is_demo)}
			<p class="notice">Le catalogue contient actuellement des combats de démonstration.</p>
		{/if}
		<div class="encounter-filters">
			<div class="encounter-search">
				<label for="encounter-search">Rechercher un combat</label>
				<input id="encounter-search" type="text" role="combobox" aria-autocomplete="list"
					aria-expanded={open} aria-controls={open ? 'encounter-suggestions' : undefined}
					aria-activedescendant={open && activeIndex >= 0 ? 'encounter-option-' + visibleResults[activeIndex]?.id : undefined}
					autocomplete="off" value={search} oninput={handleSearch}
					onfocus={() => { open = true; activeIndex = -1; }}
					onblur={() => { open = false; activeIndex = -1; }}
					onkeydown={handleKeydown}
					placeholder="Nom du donjon ou du combat de quête" />
				{#if open}
					<div class="encounter-suggestions">
						<div class="suggestion-count" role="status">{results.length} résultat{results.length === 1 ? '' : 's'}{results.length > visibleResults.length ? ' · Affine ta recherche pour voir les autres' : ''}</div>
						<div id="encounter-suggestions" role="listbox" aria-label="Combats proposés">
							{#each visibleResults as entry, index (entry.id)}
								<button type="button" role="option" id={'encounter-option-' + entry.id}
									aria-selected={entry.id === encounterId} tabindex="-1"
									class:highlighted={index === activeIndex} onpointerdown={(event) => event.preventDefault()}
									onclick={() => selectEncounter(entry)}>
									<span><strong>{entry.title}</strong><small>{entry.kind}{entry.is_demo ? ' · Démo' : ''}</small></span>
									<span class="suggestion-level">Niv. {entry.level}</span>
								</button>
							{:else}<p class="empty-suggestion">Aucun combat ne correspond à ta recherche.</p>{/each}
						</div>
					</div>
				{/if}
			</div>
			<label>Type<select value={kind} onchange={(event) => {
				kind = event.currentTarget.value;
				if (selected && kind && selected.kind !== kind) clearSelection();
				activeIndex = -1;
			}}><option value="">Tous les types</option>{#each fightKinds as type}<option>{type}</option>{/each}</select></label>
		</div>
		<input type="hidden" name="encounterId" value={encounterId} />

		{#if selected}
			<div class="selected-encounter">
				<div><strong>{selected.title}</strong><p>{selected.kind} · Niveau {selected.level}{selected.is_demo ? ' · Démonstration' : ''}</p></div>
				<button type="button" class="secondary" onclick={() => { clearSelection(); document.getElementById('encounter-search')?.focus(); }}>Changer</button>
			</div>
		{/if}
	</section>
	<section class="panel publish-form">
		<h2>Stratégie</h2>
		<label>Description<textarea name="description" rows="7" bind:value={description} placeholder="Décris ta composition et les étapes du combat." required maxlength="10000"></textarea></label>
		<button class="button" type="submit" disabled={!selected || !description.trim() || saving}>{saving ? 'Enregistrement...' : 'Enregistrer le brouillon'}</button>
		{#if message || form?.message}<p role="status">{message || form?.message}</p>{/if}
	</section>
</form>
