<script lang="ts">
	import GameIcon from '#lib/components/GameIcon.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	let nextTarget = $derived(form && 'next' in form && typeof form.next === 'string' ? form.next : data.next);
</script>

<Seo title="Connexion — Dofight" description="Connecte-toi avec Discord ou Google pour publier et gérer tes combats DOFUS sur Dofight." noindex />
<section class="panel publish-form auth-panel">
	<h1 class="sr-only">Connexion</h1>
	<div class="auth-art" aria-hidden="true"><GameIcon name="tofu" size={64} /><GameIcon name="royalTofu" size={100} /><GameIcon name="tofu" size={64} /></div>
	{#if !data.authAvailable}
		<p>Les comptes seront disponibles lorsque la base Supabase sera connectée.</p>
	{:else}
		<p>Connecte-toi avec Discord ou Google pour créer ton compte, publier des combats et gérer ton profil. La bibliothèque et les fiches restent consultables sans compte.</p>
		<form class="publish-form" method="POST" action="?/discord">
			<input type="hidden" name="next" value={nextTarget} />
			<label class="checkbox-row">
				<input name="acceptTerms" type="checkbox" required /><span>
					J’accepte les <a class="muted-link" href="/cgu" target="_blank">conditions générales</a> (version du {data.termsUpdatedLabel}) et la
					<a class="muted-link" href="/confidentialite" target="_blank">politique de confidentialité</a>.
				</span>
			</label>
			<div class="auth-provider-buttons">
				<button class="button" type="submit">Continuer avec Discord</button>
				<button class="button secondary" type="submit" formaction="?/google">Continuer avec Google</button>
			</div>
		</form>
		{#if form?.message}<p class="notice" role="status">{form.message}</p>{/if}
		{#if data.callbackFailed}<p class="notice" role="alert">La connexion a échoué ou a été annulée. Réessaie.</p>{/if}
		{#if data.signupBlocked}<p class="notice" role="alert">Les inscriptions sont temporairement suspendues : la création d’un nouveau compte est bloquée. Les comptes existants peuvent toujours se connecter.</p>{/if}
		{#if data.signupsSuspended && !data.signupBlocked}<p class="notice" role="status">Les inscriptions sont temporairement suspendues. Les comptes existants peuvent toujours se connecter.</p>{/if}
	{/if}
</section>
