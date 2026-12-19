<script lang="ts">
	import Seo from '#lib/components/Seo.svelte';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	let signup = $state(false);
	let nextTarget = $derived(form && 'next' in form && typeof form.next === 'string' ? form.next : data.next);
</script>
<Seo title="Connexion — Dofight" description="Connecte-toi à Dofight ou crée un compte pour publier et gérer tes combats DOFUS." noindex />
<section class="panel publish-form auth-panel">
	<h1 class="sr-only">{signup ? 'Créer un compte' : 'Connexion'}</h1>
	{#if !data.authAvailable}
		<p>Les comptes seront disponibles lorsque la base Supabase sera connectée.</p>
	{:else}
		<div class="auth-tabs"><button type="button" class:current={!signup} onclick={() => signup = false}>Se connecter</button><button type="button" class:current={signup} onclick={() => signup = true}>Créer un compte</button></div>
		<form class="publish-form" method="POST" action={signup ? '?/signup' : '?/login'}>
			<input type="hidden" name="next" value={nextTarget} />
			<label>Adresse e-mail<input name="email" type="email" autocomplete="email" required maxlength="254" /></label>
			<label>Mot de passe<input name="password" type="password" autocomplete={signup ? 'new-password' : 'current-password'} minlength="8" maxlength="128" required /></label>
			{#if signup}
				<label class="checkbox-row"><input name="acceptTerms" type="checkbox" required /><span>J’accepte les <a class="muted-link" href="/cgu" target="_blank">conditions générales</a> et la <a class="muted-link" href="/confidentialite" target="_blank">politique de confidentialité</a>.</span></label>
			{/if}
			<button class="button" type="submit">{signup ? 'Créer mon compte' : 'Se connecter'}</button>
		</form>
		{#if form?.message}<p class="notice" role="status">{form.message}</p>{/if}
		{#if data.callbackFailed}<p class="notice" role="alert">Le lien de confirmation a expiré ou est invalide.</p>{/if}
		{#if !signup}<p><a class="muted-link" href="/mot-de-passe-oublie">Mot de passe oublié ?</a></p>{/if}
	{/if}
</section>
