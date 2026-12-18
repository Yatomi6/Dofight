<script lang="ts">
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	let signup = $state(false);
</script>
<svelte:head><title>Connexion — Dofight</title></svelte:head>
<div class="page-heading"><a class="muted-link" href="/">← Accueil</a><h1>{signup ? 'Créer un compte' : 'Connexion'}</h1><p>Retrouve ton espace personnel Dofight.</p></div>
<section class="panel publish-form">
	{#if !data.authAvailable}
		<p>Les comptes seront disponibles lorsque la base Supabase sera connectée.</p>
	{:else}
		<div class="auth-tabs"><button type="button" class:current={!signup} onclick={() => signup = false}>Se connecter</button><button type="button" class:current={signup} onclick={() => signup = true}>Créer un compte</button></div>
		<form class="publish-form" method="POST" action={signup ? '?/signup' : '?/login'}>
			<label>Adresse e-mail<input name="email" type="email" autocomplete="email" required maxlength="254" /></label>
			<label>Mot de passe<input name="password" type="password" autocomplete={signup ? 'new-password' : 'current-password'} minlength="8" maxlength="128" required /></label>
			<button class="button" type="submit">{signup ? 'Créer mon compte' : 'Se connecter'}</button>
		</form>
		{#if form?.message}<p role="status">{form.message}</p>{/if}
		{#if data.callbackFailed}<p role="alert">Le lien de confirmation a expiré ou est invalide.</p>{/if}
	{/if}
</section>
