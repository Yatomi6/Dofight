<script lang="ts">
	import { page } from '$app/state';
	import { hideOnError } from '#lib/actions.js';
	import Seo from '#lib/components/Seo.svelte';
	let status = $derived(page.status);
	let isNotFound = $derived(status === 404);
	let title = $derived(isNotFound ? 'Page introuvable — Dofight' : 'Erreur — Dofight');
	let message = $derived(isNotFound ? 'Cette page n’existe pas ou a été déplacée. Vérifie l’adresse ou reviens vers la bibliothèque.' : 'Une erreur est survenue. Réessaie dans un instant ou reviens à l’accueil.');
</script>

<Seo {title} description={message} noindex />
<section class="panel error-panel">
	<img class="error-art" src="https://api.dofindex.com/images/monsters/2x/74.png" alt="" width="92" height="92" loading="lazy" use:hideOnError />
	<p class="eyebrow">Erreur {status}</p>
	<h1>{isNotFound ? 'Page introuvable' : 'Erreur inattendue'}</h1>
	<p>{message}</p>
	<div class="error-actions">
		<a class="button" href="/">Retour à l’accueil</a>
		<a class="secondary error-link" href="/combats">Voir les combats</a>
		<a class="muted-link" href="/statistiques">Consulter les statistiques</a>
	</div>
</section>
