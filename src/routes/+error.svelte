<script lang="ts">
	import { page } from '$app/state';
	import GameIcon from '#lib/components/GameIcon.svelte';
	import Seo from '#lib/components/Seo.svelte';
	let status = $derived(page.status);
	let isNotFound = $derived(status === 404);
	let title = $derived(isNotFound ? 'Page introuvable — Dofight' : 'Erreur — Dofight');
	let message = $derived(isNotFound ? 'Cette page n’existe pas ou a été déplacée. Vérifie l’adresse ou reviens vers la bibliothèque.' : 'Une erreur est survenue. Réessaie dans un instant ou reviens à l’accueil.');
</script>

<Seo {title} description={message} noindex />
<section class="panel error-panel">
	<div class="error-art"><GameIcon name="royal" size={92} /></div>
	<p class="eyebrow">Erreur {status}</p>
	<h1>{isNotFound ? 'Page introuvable' : 'Erreur inattendue'}</h1>
	<p>{message}</p>
	<div class="error-actions">
		<a class="button" href="/">Retour à l’accueil</a>
		<a class="secondary error-link" href="/combats">Voir les combats</a>
		<a class="muted-link" href="/statistiques">Consulter les statistiques</a>
	</div>
</section>
