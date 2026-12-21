<script lang="ts">
	import { page } from '$app/state';
	import GameIcon from '#lib/components/GameIcon.svelte';
	import Seo from '#lib/components/Seo.svelte';
	let status = $derived(page.status);
	let isNotFound = $derived(status === 404);
	let isUnavailable = $derived(status === 503);
	let title = $derived(isUnavailable ? 'Service temporairement indisponible — Dofight' : isNotFound ? 'Page introuvable — Dofight' : 'Erreur — Dofight');
	let message = $derived(isUnavailable ? page.error?.message || 'Le service est temporairement indisponible. Réessaie dans quelques instants.' : isNotFound ? 'Cette page n’existe pas ou a été déplacée. Vérifie l’adresse ou reviens vers la bibliothèque.' : 'Une erreur est survenue. Réessaie dans un instant ou reviens à l’accueil.');
</script>

<Seo {title} description={message} noindex />
<section class="panel error-panel">
	<div class="error-art"><GameIcon name="royal" size={92} /></div>
	<p class="eyebrow">{isNotFound ? 'Erreur 404' : `Erreur ${status}`}</p>
	<h1>{isUnavailable ? 'Service temporairement indisponible' : isNotFound ? 'Page introuvable' : 'Erreur inattendue'}</h1>
	<p>{message}</p>
	<div class="error-actions">
		<a class="button" href="/">Retour à l’accueil</a>
		{#if !isUnavailable}
			<a class="secondary error-link" href="/combats">Voir les combats</a>
			<a class="muted-link" href="/statistiques">Consulter les statistiques</a>
		{/if}
	</div>
</section>
