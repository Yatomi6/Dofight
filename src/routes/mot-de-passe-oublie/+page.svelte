<script lang="ts">
	import Seo from '#lib/components/Seo.svelte';
	import type { PageProps } from './$types';
	let { form }: PageProps = $props();
</script>
<Seo title="Mot de passe oublié — Dofight" description="Demande un lien sécurisé pour choisir un nouveau mot de passe Dofight." noindex />
<section class="panel publish-form auth-panel">
	<h1>Mot de passe oublié</h1>
	<p>Indique l’adresse e-mail de ton compte. Un lien sécurisé te permettra de choisir un nouveau mot de passe.</p>
	{#if form?.message}<p class="notice" role="status">{form.message}</p>{/if}
	<form class="publish-form" method="POST">
		<label>Adresse e-mail<input name="email" type="email" autocomplete="email" required maxlength="254" /></label>
		<button class="button" type="submit">Envoyer le lien</button>
	</form>
	<p><a class="muted-link" href="/connexion">← Retour à la connexion</a></p>
</section>
