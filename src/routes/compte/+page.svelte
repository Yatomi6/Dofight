<script lang="ts">
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
</script>
<svelte:head><title>Mon compte — Dofight</title></svelte:head>
<div class="page-heading"><a class="muted-link" href="/">← Accueil</a><h1>Mon compte</h1><p>{data.email}</p></div>
<section class="panel publish-form">
	<h2>Mon profil</h2>
	{#if data.admin}<a class="muted-link" href="/administration">Gérer le catalogue →</a>{/if}
	<form class="publish-form" method="POST" action="?/profile">
		<label>Pseudo<input name="displayName" value={data.displayName} minlength="2" maxlength="40" required /></label>
		<button class="button" type="submit">Enregistrer</button>
	</form>
	{#if form?.message}<p role="status">{form.message}</p>{/if}
	<form method="POST" action="?/logout"><button class="secondary" type="submit">Se déconnecter</button></form>
</section>
