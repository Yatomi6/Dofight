<script lang="ts">
	import Seo from '#lib/components/Seo.svelte';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
</script>
<Seo title="Nouveau mot de passe — Dofight" description="Choisis un nouveau mot de passe pour ton compte Dofight." noindex />
<section class="panel publish-form auth-panel">
	<h1>Nouveau mot de passe</h1>
	<p>Compte : {data.email}</p>
	{#if form?.message}<p class="notice" role="status">{form.message}</p>{/if}
	<form class="publish-form" method="POST">
		<label>Nouveau mot de passe<input name="password" type="password" autocomplete="new-password" minlength="8" maxlength="128" required /></label>
		<label>Confirmation<input name="confirmPassword" type="password" autocomplete="new-password" minlength="8" maxlength="128" required /></label>
		<button class="button" type="submit">Enregistrer le mot de passe</button>
	</form>
</section>
