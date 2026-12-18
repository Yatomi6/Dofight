<script lang="ts">
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	type Table = 'classes' | 'encounters' | 'bosses' | 'achievements';
	const tables: { id: Table; label: string }[] = [
		{ id: 'encounters', label: 'Combats' },
		{ id: 'bosses', label: 'Boss' },
		{ id: 'classes', label: 'Classes' },
		{ id: 'achievements', label: 'Succès' }
	];
	let selectedTable = $state<Table>('encounters');
	let selectedId = $state('');
	let entries = $derived(data[selectedTable]);
	let selected = $derived(entries.find((entry) => entry.id === selectedId));
</script>
<svelte:head><title>Administration — Dofight</title></svelte:head>
<div class="page-heading"><a class="muted-link" href="/compte">← Mon compte</a><h1>Administration du catalogue</h1><p>Modifier les références utilisées par la bibliothèque.</p></div>
<div class="detail-grid">
	<section class="panel publish-form">
		<div class="auth-tabs">{#each tables as table}<button type="button" class:current={selectedTable === table.id} onclick={() => { selectedTable = table.id; selectedId = ''; }}>{table.label}</button>{/each}</div>
		<label>Entrée<select bind:value={selectedId}><option value="">Nouvelle entrée</option>{#each entries as entry}<option value={entry.id}>{'title' in entry ? entry.title : entry.name}</option>{/each}</select></label>
		{#key selectedTable + '/' + selectedId}
			<form class="publish-form" method="POST" action="?/save">
				<input type="hidden" name="table" value={selectedTable} />
				<label>Identifiant<input name="id" value={selected?.id ?? ''} readonly={Boolean(selected)} pattern="[a-z0-9-]+" maxlength="100" required placeholder="nom-en-minuscules" /></label>
				<label>Nom<input name="name" value={selected ? ('title' in selected ? selected.title : selected.name) : ''} required maxlength={selectedTable === 'classes' ? 80 : 160} /></label>
				{#if selectedTable === 'encounters'}
					<label>Type<select name="kind" value={selected && 'kind' in selected ? selected.kind : 'Donjon'}><option>Donjon</option><option>Quête</option><option>Défi</option></select></label>
					<label>Niveau<input name="level" type="number" min="1" max="200" value={selected && 'level' in selected ? selected.level : 200} required /></label>
					<label>Démonstration<select name="is_demo" value={selected && 'is_demo' in selected ? String(selected.is_demo) : 'false'}><option value="false">Non</option><option value="true">Oui</option></select></label>
				{:else if selectedTable === 'bosses' || selectedTable === 'achievements'}
					<label>Combat associé<select name="encounter_id" required value={selected && 'encounter_id' in selected ? selected.encounter_id : ''}><option value="">Choisir un combat</option>{#each data.encounters as encounter}<option value={encounter.id}>{encounter.title}</option>{/each}</select></label>
				{/if}
				<button class="button" type="submit">Enregistrer</button>
			</form>
		{/key}
		{#if selected}<form method="POST" action="?/remove" onsubmit={(event) => { if (!confirm('Supprimer cette entrée du catalogue ?')) event.preventDefault(); }}><input type="hidden" name="table" value={selectedTable} /><input type="hidden" name="id" value={selected.id} /><button class="secondary" type="submit">Supprimer cette entrée</button></form>{/if}
		{#if form?.message}<p role="status">{form.message}</p>{/if}
	</section>
	<section class="panel">
		<h2>Références disponibles</h2>
		<dl>{#each tables as table}<dt>{table.label}</dt><dd>{data[table.id].length}</dd>{/each}</dl>
		<p>Les publications de joueurs seront gérées séparément du catalogue des combats.</p>
	</section>
</div>
