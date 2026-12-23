<script lang="ts">
	import GameIcon from '#lib/components/GameIcon.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { LEGAL_CONTACT, TERMS_REMOVAL_RETENTION } from '#lib/legal.js';
	import { REMOVAL_TARGET_TYPES } from '#lib/moderation.js';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
</script>

<Seo title="Retrait de contenu — Dofight" description="Demander le retrait d’un contenu Dofight sans créer de compte, ou signaler une atteinte à ses droits." />
<article class="panel legal-panel">
	<h1><GameIcon name="shield" size={38} />Retrait de contenu et droits</h1>
	<p>
		Cette page permet à toute personne, <strong>sans compte Dofight</strong>, de demander le retrait ou la correction d’un contenu publié sur Dofight, ou de signaler une atteinte à ses droits (données personnelles, droit d’auteur, vie privée, contenu illégal). Les demandes sont lues par l’équipe de modération et traitées de manière confidentielle.
	</p>
	<p>
		Si tu as un compte Dofight, tu peux aussi <a class="muted-link" href="/combats">signaler directement un combat</a>, une capture, un timecode, un profil ou une contribution de guide depuis sa page. Pour contester une sanction, écris à <a class="muted-link" href={`mailto:${LEGAL_CONTACT}`}>{LEGAL_CONTACT}</a> ou utilise ce formulaire en choisissant « Autre contenu ou demande ».
	</p>
	{#if form?.message}
		<p class="notice" class:notice-error={Boolean(form && 'error' in form && form.error)} role={form && 'error' in form && form.error ? 'alert' : 'status'}>{form.message}</p>
	{/if}
	<section class="panel publish-form" aria-labelledby="removal-form-title">
		<h2 id="removal-form-title">Formulaire de demande</h2>
		<p class="field-hint">Les champs marqués d’un astérisque sont obligatoires. N’indique pas de donnée sensible inutile (santé, pièce d’identité, etc.) dans le message.</p>
		<form method="POST" action="?/request" class="publish-form">
			<div class="form-grid">
				<label>
					Nom ou pseudonyme *
					<input name="requesterName" required minlength="2" maxlength="80" autocomplete="name" />
				</label>
				<label>
					Adresse e-mail de réponse *
					<input name="requesterEmail" type="email" required maxlength="254" autocomplete="email" placeholder="nom@exemple.fr" />
				</label>
			</div>
			<label>
				Type de contenu concerné *
				<select name="targetType" required>
					{#each REMOVAL_TARGET_TYPES as target (target.value)}
						<option value={target.value}>{target.label}</option>
					{/each}
				</select>
			</label>
			<label>
				Lien de la page ou du contenu concerné
				<input name="targetUrl" type="url" maxlength="500" placeholder="https://dofight.vercel.app/combats/…" />
			</label>
			<label>
				Libellé ou description courte du contenu
				<input name="targetLabel" maxlength="200" placeholder="Ex. : capture d’écran du combat contre le Roi Nidas" />
			</label>
			<label>
				Pourquoi ce contenu doit-il être retiré ? *
				<textarea name="message" rows="6" required minlength="20" maxlength="2000" placeholder="Explique la demande, tes droits ou la nature du préjudice (20 à 2000 caractères)."></textarea>
			</label>
			<button class="button" type="submit">Envoyer la demande de retrait</button>
		</form>
	</section>
	<h2>Comment la demande est-elle traitée ?</h2>
	<ul>
		<li>La demande est enregistrée dans un espace réservé à l’équipe de modération (administrateurs et modérateurs désignés). Ton nom, ton adresse e-mail et ton message ne sont pas publiés et ne sont pas recopiés dans le journal d’audit.</li>
		<li>L’équipe vérifie le contenu signalé et peut le masquer ou le retirer à titre conservatoire, puis te répond à l’adresse indiquée.</li>
		<li>Tu peux demander le retrait d’une capture, d’un combat, d’un profil, d’un timecode, d’une contribution de guide, d’un record contesté ou de tout autre contenu.</li>
		<li>Les demandes sont limitées à 5 par adresse e-mail sur 24 heures. Elles sont conservées {TERMS_REMOVAL_RETENTION}.</li>
		<li>Pour une urgence (contenu illégal, menace, données personnelles), précise-le dans le message et écris aussi à <a class="muted-link" href={`mailto:${LEGAL_CONTACT}`}>{LEGAL_CONTACT}</a>.</li>
	</ul>
	{#if data.loggedIn}
		<p class="field-hint">Tu es connecté : tu peux aussi <a class="muted-link" href="/compte">signaler ou contester une sanction depuis « Mon compte »</a>.</p>
	{/if}
	<h2>Données personnelles et droits</h2>
	<p>
		Pour exercer tes droits d’accès, de rectification, d’effacement, de limitation ou d’opposition, ou pour contester une sanction, tu peux utiliser ce formulaire ou écrire à <a class="muted-link" href={`mailto:${LEGAL_CONTACT}`}>{LEGAL_CONTACT}</a>. Le détail des traitements et des durées de conservation figure dans la
		<a class="muted-link" href="/confidentialite">politique de confidentialité</a>. Tu peux aussi saisir la CNIL en France (cnil.fr).
	</p>
</article>
