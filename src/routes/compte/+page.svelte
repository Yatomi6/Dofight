<script lang="ts">
	import Seo from '#lib/components/Seo.svelte';
	import { hideOnError } from '#lib/actions.js';
	import { formatDateTime, formatDuration, formatPublicationDate } from '#lib/catalogue.js';
	import { notificationSummary } from '#lib/follows.js';
	import { MAX_PROFILE_BIO, MAX_PROFILE_LINKS } from '#lib/profile.js';
	import { untrack } from 'svelte';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	let bio = $state(untrack(() => data.bio));
	let profileLinks = $state(untrack(() => data.links.map((link) => ({ ...link }))));

	function addProfileLink() {
		if (profileLinks.length < MAX_PROFILE_LINKS) profileLinks.push({ label: '', url: '' });
	}
	function removeProfileLink(index: number) {
		profileLinks.splice(index, 1);
	}
</script>
<Seo title="Mon compte — Dofight" description="Gère ton profil, tes publications et la sécurité de ton compte Dofight." noindex />
<h1 class="sr-only">Mon compte</h1>
{#if data.banned !== null}
	<p class="notice" role="alert">Ton compte est suspendu par la modération{data.banned ? ' : ' + data.banned : ''}. Tu ne peux pas publier ni signaler de combat.</p>
{/if}
{#if form?.message}<p class="notice" role="status">{form.message}</p>{/if}
<div class="account-grid">
	<div class="account-column">
		<section class="panel publish-form">
			<h2>Mon profil</h2>
			<p class="account-email">{data.email}</p>
			{#if data.admin}<a class="muted-link" href="/administration">Gérer le catalogue et la modération →</a>{/if}
			<form class="publish-form" method="POST" action="?/profile">
				<label>Pseudo public<input name="displayName" value={data.displayName} minlength="2" maxlength="40" required autocomplete="nickname" /></label>
				<p class="field-hint">Obligatoire pour publier. Il doit être unique et apparaît sur tes publications.</p>
				<label>Bio <span class="field-hint">{bio.length}/{MAX_PROFILE_BIO}</span><textarea name="bio" rows="4" maxlength={MAX_PROFILE_BIO} bind:value={bio} placeholder="Présente-toi, tes classes, tes donjons préférés…"></textarea></label>
				<div class="profile-links-editor">
					<p class="field-label">Liens <span class="field-hint">http(s) uniquement, {MAX_PROFILE_LINKS} maximum</span></p>
					{#each profileLinks as link, index (index)}
						<div class="profile-link-row">
							<label>Libellé<input name="linkLabel" maxlength="40" bind:value={link.label} aria-label={`Libellé du lien ${index + 1}`} placeholder="Ex. : chaîne, guide…" /></label>
							<label>URL<input name="linkUrl" type="url" maxlength="300" bind:value={link.url} aria-label={`URL du lien ${index + 1}`} placeholder="https://…" /></label>
							<button class="secondary" type="button" onclick={() => removeProfileLink(index)} aria-label={`Retirer le lien ${index + 1}`}>Retirer</button>
						</div>
					{/each}
					{#if profileLinks.length < MAX_PROFILE_LINKS}
						<button class="secondary" type="button" onclick={addProfileLink}>Ajouter un lien</button>
					{/if}
				</div>
				<button class="button" type="submit">Enregistrer le profil</button>
			</form>
			<div class="account-links">
				{#if data.displayName}<a class="muted-link" href={'/auteurs/' + data.userId}>Voir mon profil public</a>{/if}
				<a class="muted-link" href="/publier">Publier un combat</a>
				<a class="muted-link" href="/compte/export">Exporter mes données (JSON)</a>
				<form method="POST" action="?/logout"><button class="secondary" type="submit">Se déconnecter</button></form>
			</div>
		</section>
		<section class="panel publish-form">
			<div class="panel-heading-row">
				<h2>Notifications {#if data.unreadNotifications > 0}<span class="sample">{data.unreadNotifications} non lue{data.unreadNotifications === 1 ? '' : 's'}</span>{/if}</h2>
				{#if data.unreadNotifications > 0}
					<form method="POST" action="?/markAllNotificationsRead"><button class="secondary" type="submit">Tout marquer comme lu</button></form>
				{/if}
			</div>
			<p class="field-hint">Suis un auteur depuis son profil public pour être prévenu de ses nouveaux combats et des modifications de ses données (hors description).</p>
			{#if data.notifications.length}
				<ul class="notifications-list">
					{#each data.notifications as notification (notification.id)}
						<li class="notification-item" class:unread={!notification.readAt}>
							<div class="notification-copy">
								<span>
									<strong>{notification.authorName}</strong>
									{notification.type === 'new_fight' ? ' a publié un nouveau combat' : ' a modifié ce combat'} : 
									{#if notification.fightAvailable && notification.fightId}<a class="muted-link" href={'/combats/' + notification.fightId}>{notification.fightTitle}</a>{:else}<span>{notification.fightTitle}</span>{/if}
								</span>
								{#if notification.type === 'fight_updated'}<span class="notification-changes">{notificationSummary(notification.type, notification.changes)}</span>{/if}
								<span class="notification-meta">{formatDateTime(notification.createdAt)}{notification.readAt ? ' · Lu' : ''}</span>
							</div>
							{#if !notification.readAt}
								<form method="POST" action="?/markNotificationRead">
									<input type="hidden" name="id" value={notification.id} />
									<button class="secondary" type="submit">Marquer comme lu</button>
								</form>
							{/if}
						</li>
					{/each}
				</ul>
				{#if data.notificationsHasMore}
					<p><a class="muted-link" href={`/compte?notifs=${data.nextNotificationsPage}`}>Afficher plus de notifications</a></p>
				{/if}
			{:else}
				<p>Tu n’as pas encore de notification.</p>
			{/if}
		</section>
		<section class="panel publish-form">
			<h2>Auteurs suivis <span class="sample">{data.followedAuthors.length}</span></h2>
			{#if data.followedAuthors.length}
				<ul class="followed-list">
					{#each data.followedAuthors as author (author.id)}
						<li>
							<a class="muted-link" href={'/auteurs/' + author.id}>{author.name}</a>
							<form method="POST" action="?/unfollowAuthor">
								<input type="hidden" name="authorId" value={author.id} />
								<button class="secondary" type="submit">Ne plus suivre</button>
							</form>
						</li>
					{/each}
				</ul>
			{:else}
				<p>Tu ne suis encore aucun auteur. Ouvre un profil public et clique sur « Suivre cet auteur ».</p>
			{/if}
		</section>
		<section class="panel publish-form">
			<h2>Mes favoris <span class="sample">{data.favoriteCount}</span></h2>
			<p class="field-hint">{data.favoriteCount} combat{data.favoriteCount === 1 ? '' : 's'} favori{data.favoriteCount === 1 ? '' : 's'}</p>
			{#if data.favorites.length}
				<div class="fight-list">
					{#each data.favorites as favorite (favorite.id)}
						<div class="fight-row">
							<div class="fight-name">
								<strong>{favorite.title}</strong>
								<span>Niveau {favorite.level} · {favorite.turns} tours · {formatDuration(favorite.duration_seconds)}</span>
								{#if favorite.boss_details.some(boss => boss.image)}
									<span class="boss-thumbs">{#each favorite.boss_details as boss}{#if boss.image}<img src={boss.image} alt={boss.name} title={boss.name} width="26" height="26" loading="lazy" use:hideOnError />{/if}{/each}</span>
								{/if}
							</div>
							<div class="account-actions">
								<a class="muted-link" href={'/combats/' + favorite.id}>Voir</a>
								<form method="POST" action="?/removeFavorite">
									<input type="hidden" name="id" value={favorite.id} />
									<button class="secondary" type="submit">Retirer</button>
								</form>
							</div>
						</div>
					{/each}
				</div>
			{:else}
				<p>Tu n’as pas encore de combat favori. Clique sur « Ajouter aux favoris » depuis une fiche combat pour le retrouver ici.</p>
			{/if}
		</section>
		<section class="panel publish-form">
			<h2>Modifier mes publications</h2>
			{#if data.publications.length}
				<div class="fight-list">
					{#each data.publications as publication (publication.id)}
						<div class="fight-row">
							<div class="fight-name">
								<strong>{publication.title}{#if !publication.published} <span class="sample">Masquée</span>{/if}</strong>
								<span>Niveau {publication.level} · {publication.turns} tours · {formatDuration(publication.duration_seconds)} · {formatPublicationDate(publication.created_at)}</span>
								{#if publication.bosses.some(boss => boss.image)}
									<span class="boss-thumbs">{#each publication.bosses as boss}{#if boss.image}<img src={boss.image} alt={boss.name} title={boss.name} width="26" height="26" loading="lazy" use:hideOnError />{/if}{/each}</span>
								{/if}
							</div>
							<div class="account-actions">
								{#if publication.published}<a class="muted-link" href={'/combats/' + publication.id}>Voir</a>{/if}
								<a class="header-action" href={'/compte/combats/' + publication.id}>Modifier</a>
								<form method="POST" action="?/deletePublication" onsubmit={(event) => { if (!confirm('Supprimer définitivement cette publication ?')) event.preventDefault(); }}>
									<input type="hidden" name="id" value={publication.id} />
									<button class="secondary danger" type="submit">Supprimer</button>
								</form>
							</div>
						</div>
					{/each}
				</div>
			{:else}
				<p>Tu n’as pas encore publié de combat.</p>
			{/if}
		</section>
	</div>
	<div class="account-column">
		<section class="panel publish-form">
			<h2>Sécurité du compte</h2>
			<form class="publish-form" method="POST" action="?/changeEmail">
				<label>Nouvelle adresse e-mail<input name="newEmail" type="email" autocomplete="email" maxlength="254" required /></label>
				<label>Mot de passe actuel<input name="password" type="password" autocomplete="current-password" minlength="8" maxlength="128" required /></label>
				<p class="field-hint">Un e-mail de confirmation est envoyé à la nouvelle adresse.</p>
				<button class="button" type="submit">Changer d’adresse e-mail</button>
			</form>
			<form class="publish-form" method="POST" action="?/changePassword">
				<label>Mot de passe actuel<input name="currentPassword" type="password" autocomplete="current-password" minlength="8" maxlength="128" required /></label>
				<label>Nouveau mot de passe<input name="newPassword" type="password" autocomplete="new-password" minlength="8" maxlength="128" required /></label>
				<label>Confirmer le nouveau mot de passe<input name="confirmPassword" type="password" autocomplete="new-password" minlength="8" maxlength="128" required /></label>
				<button class="button" type="submit">Changer le mot de passe</button>
			</form>
		</section>
		<section class="panel publish-form danger-zone">
			<h2>Supprimer mon compte</h2>
			<p>Cette action est définitive : ton profil, tes publications et tes signalements sont supprimés.</p>
			<form class="publish-form" method="POST" action="?/deleteAccount" onsubmit={(event) => { if (!confirm('Supprimer définitivement ton compte et toutes tes publications ?')) event.preventDefault(); }}>
				<label>Mot de passe actuel<input name="password" type="password" autocomplete="current-password" minlength="8" maxlength="128" required /></label>
				<label>Écris SUPPRIMER pour confirmer<input name="confirmation" type="text" pattern="SUPPRIMER" autocomplete="off" required /></label>
				<button class="button danger" type="submit">Supprimer définitivement mon compte</button>
			</form>
		</section>
	</div>
</div>
