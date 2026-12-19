<script lang="ts">
	import { formatDuration, formatPublicationDate } from '#lib/catalogue.js';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
</script>
<svelte:head><title>Mon compte — Dofight</title></svelte:head>
<section class="panel publish-form">
	<h2>Mon profil</h2>
	<p class="account-email">{data.email}</p>
	{#if data.admin}<a class="muted-link" href="/administration">Gérer le catalogue →</a>{/if}
	<form class="publish-form" method="POST" action="?/profile">
		<label>Pseudo<input name="displayName" value={data.displayName} minlength="2" maxlength="40" required /></label>
		<button class="button" type="submit">Enregistrer</button>
	</form>
	{#if form?.message}<p role="status">{form.message}</p>{/if}
	<form method="POST" action="?/logout"><button class="secondary" type="submit">Se déconnecter</button></form>
</section>
<section class="panel account-publications">
	<h2>Mes publications</h2>
	{#if data.publications.length}
		<div class="fight-list">
			{#each data.publications as publication}
				<div class="fight-row">
					<div class="fight-name">
						<strong>{publication.title}</strong>
						<span>Niveau {publication.level} · {publication.turns} tours · {formatDuration(publication.duration_seconds)} · Publié le {formatPublicationDate(publication.created_at)}</span>
						{#if publication.bosses.some(boss => boss.image)}
							<span class="boss-thumbs">{#each publication.bosses as boss}{#if boss.image}<img src={boss.image} alt={boss.name} title={boss.name} width="26" height="26" loading="lazy" />{/if}{/each}</span>
						{/if}
					</div>
					<div class="account-actions">
						<a class="muted-link" href={'/combats/' + publication.id}>Voir</a>
						<a class="header-action" href={'/compte/combats/' + publication.id}>Modifier</a>
					</div>
				</div>
			{/each}
		</div>
	{:else}
		<p>Tu n’as pas encore publié de combat.</p>
	{/if}
</section>
