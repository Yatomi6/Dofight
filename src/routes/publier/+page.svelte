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
		(!kind || item.kind === kind) && normalize(item.title).includes(normalize(search.trim()))
	));
	let groups = $derived(fightKinds.map((type) => ({
		type,
		entries: results.filter((item) => item.kind === type)
	})).filter((group) => group.entries.length));

	function resetSelectionIfHidden() {
		if (encounterId && !results.some((item) => item.id === encounterId)) encounterId = '';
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
			if (entry) encounterId = entry.id;
			else if (draft.encounterId || draft.title) message = 'Ton ancien brouillon a été restauré. Choisis un combat du catalogue.';
		} catch {
			message = 'Le brouillon local est indisponible.';
		}
	}
	onMount(restoreDraft);

	function label(entry: Encounter) {
		return entry.title + ' — Niv. ' + entry.level + (entry.is_demo ? ' · Démo' : '');
	}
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
		<div><h2>Choisir le combat</h2><p>{data.encounters.length} combat{data.encounters.length === 1 ? '' : 's'} dans le catalogue.</p></div>
		{#if data.encounters.length > 0 && data.encounters.every(item => item.is_demo)}
			<p class="notice">Le catalogue contient actuellement des combats de démonstration.</p>
		{/if}
		<div class="encounter-filters">
			<label>Rechercher un combat<input type="search" value={search} oninput={(event) => { search = event.currentTarget.value; resetSelectionIfHidden(); }} placeholder="Nom du donjon ou du combat de quête" /></label>
			<label>Type<select value={kind} onchange={(event) => { kind = event.currentTarget.value; resetSelectionIfHidden(); }}><option value="">Tous les types</option>{#each fightKinds as type}<option>{type}</option>{/each}</select></label>
		</div>
		<label>Combat du catalogue
			<select name="encounterId" bind:value={encounterId} required disabled={results.length === 0}>
				<option value="">Choisir parmi les propositions</option>
				{#each groups as group (group.type)}
					<optgroup label={group.type}>
						{#each group.entries as entry (entry.id)}
							<option value={entry.id}>{label(entry)}</option>
						{/each}
					</optgroup>
				{/each}
			</select>
		</label>
		{#if results.length === 0}<p role="status">Aucune proposition ne correspond à ta recherche.</p>
		{:else}<span class="result-count" aria-live="polite">{results.length} proposition{results.length === 1 ? '' : 's'}</span>{/if}
		{#if selected}
			<div class="selected-encounter">
				<div><strong>{selected.title}</strong><p>{selected.kind} · Niveau {selected.level}{selected.is_demo ? ' · Démonstration' : ''}</p></div>
				<button type="button" class="secondary" onclick={() => encounterId = ''}>Changer</button>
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
