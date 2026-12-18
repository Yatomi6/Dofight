<script lang="ts">
	import { onMount } from 'svelte';
	let title = $state('');
	let kind = $state('Donjon');
	let description = $state('');
	let message = $state('');
	onMount(() => {
		try {
			const stored = localStorage.getItem('dofight-draft');
			if (stored) {
				const draft = JSON.parse(stored);
				title = draft.title ?? '';
				kind = draft.kind ?? 'Donjon';
				description = draft.description ?? '';
			}
		} catch { message = 'Le brouillon local est indisponible.'; }
	});
	function save(event: SubmitEvent) {
		event.preventDefault();
		try {
			localStorage.setItem('dofight-draft', JSON.stringify({ title, kind, description }));
			message = 'Brouillon enregistré sur cet appareil.';
		} catch { message = 'Impossible d’enregistrer le brouillon sur cet appareil.'; }
	}
</script>
<svelte:head><title>Publier un combat — Dofight</title></svelte:head>
<div class="page-heading"><a class="muted-link" href="/">← Accueil</a><h1>Partager un combat</h1><p>Prépare ton brouillon sur cet appareil. La publication publique viendra avec les comptes et la base de données.</p></div>
<form class="panel publish-form" onsubmit={save}>
	<label>Nom du combat<input required bind:value={title} placeholder="Nom du combat" /></label>
	<label>Type<select bind:value={kind}><option>Donjon</option><option>Quête</option><option>Défi</option></select></label>
	<label>Stratégie<textarea required rows="7" bind:value={description} placeholder="Décris ta composition et les étapes du combat."></textarea></label>
	<button class="button" type="submit">Enregistrer le brouillon</button>
	<p role="status">{message}</p>
</form>
