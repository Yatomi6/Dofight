<script lang="ts">
	import GameIcon from '#lib/components/GameIcon.svelte';
	import AuthorAvatar from '#lib/components/AuthorAvatar.svelte';
	import AuthorLink from '#lib/components/AuthorLink.svelte';
	import FightBadges from '#lib/components/FightBadges.svelte';
	import FightVersion from '#lib/components/FightVersion.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { hideOnError } from '#lib/actions.js';
	import { formatDateTime, formatDuration, formatPublicationDate } from '#lib/catalogue.js';
	import { notificationSummary } from '#lib/follows.js';
	import { LEGAL_CONTACT } from '#lib/legal.js';
	import { MAX_PROFILE_BIO, MAX_PROFILE_LINKS } from '#lib/profile.js';
	import { untrack } from 'svelte';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	let formIsError = $derived(Boolean(form && 'error' in form && form.error));
	let bio = $state(untrack(() => data.bio));
	let profileLinks = $state(untrack(() => data.links.map((link) => ({ ...link }))));

	function addProfileLink() {
		if (profileLinks.length < MAX_PROFILE_LINKS) profileLinks.push({ label: '', url: '' });
	}
	function removeProfileLink(index: number) {
		profileLinks.splice(index, 1);
	}
</script>

<Seo title="Mon compte — Dofight" description="Gère ton profil, tes publications et tes données Dofight." noindex />
<h1 class="sr-only">Mon compte</h1>
{#if data.deletionPending}<p class="notice notice-error" role="alert">La suppression est en attente. Confirme à nouveau la suppression en bas de page pour reprendre le nettoyage.</p>{/if}
{#if data.banned !== null}
	<p class="notice" role="alert">
		Ton compte est suspendu par la modération{data.banned ? ' : ' + data.banned : ''}{#if data.banExpiresAt}
			jusqu’au {formatDateTime(data.banExpiresAt)}{:else}
			de façon permanente{/if}. Tu peux consulter et retirer tes contenus, exporter tes données et supprimer ton compte. Les publications, les modifications du profil public, les contributions et les signalements sont suspendus. Pour contester cette décision, écris à
		<a class="muted-link" href={`mailto:${LEGAL_CONTACT}?subject=${encodeURIComponent('Recours modération — ' + data.displayName)}`}>{LEGAL_CONTACT}</a>.
	</p>
{/if}
{#if form?.message}<p class="notice" class:notice-error={formIsError} role={formIsError ? 'alert' : 'status'}>
		{form.message}
	</p>{/if}
<div class="account-grid">
	<div class="account-column">
		<section class="panel publish-form">
			<div class="profile-account-head">
				<AuthorAvatar name={data.displayName} avatarUrl={data.avatarUrl} size="md" />
				<div>
					<h2><GameIcon name="tofu" size={28} />Mon profil</h2>
					<p class="account-provider">Connecté via {data.providerLabel}</p>
				</div>
			</div>
			{#if data.staffRole}<a class="muted-link" href="/administration">{data.staffRole === 'admin' ? 'Administration et modération' : 'Espace modération'} →</a>{/if}
			<form class="publish-form" method="POST" action="?/profile">
				<label>
					Pseudo public<input name="displayName" value={data.displayName} minlength="2" maxlength="40" required autocomplete="nickname" />
				</label>
				<p class="field-hint">Obligatoire pour publier. Il doit être unique et apparaît sur tes publications.</p>
				<label>
					Bio <span class="field-hint">{bio.length}/{MAX_PROFILE_BIO}</span><textarea name="bio" rows="4" maxlength={MAX_PROFILE_BIO} bind:value={bio} placeholder="Présente-toi, tes classes, tes donjons préférés…"></textarea>
				</label>
				<div class="profile-links-editor">
					<p class="field-label">
						Liens <span class="field-hint">http(s) uniquement, {MAX_PROFILE_LINKS} maximum</span>
					</p>
					{#each profileLinks as link, index (index)}
						<div class="profile-link-row">
							<label>
								Libellé<input name="linkLabel" maxlength="40" bind:value={link.label} aria-label={`Libellé du lien ${index + 1}`} placeholder="Ex. : chaîne, guide…" />
							</label>
							<label>
								URL<input name="linkUrl" type="url" maxlength="300" bind:value={link.url} aria-label={`URL du lien ${index + 1}`} placeholder="https://…" />
							</label>
							<button class="secondary" type="button" onclick={() => removeProfileLink(index)} aria-label={`Retirer le lien ${index + 1}`}> Retirer </button>
						</div>
					{/each}
					{#if profileLinks.length < MAX_PROFILE_LINKS}
						<button class="secondary" type="button" onclick={addProfileLink}>Ajouter un lien</button>
					{/if}
				</div>
				<button class="button" type="submit">Enregistrer le profil</button>
			</form>
			<div class="account-links">
				{#if data.hasProfile}<a class="muted-link" href={'/auteurs/' + data.userId}>Voir mon profil public</a>{/if}
				<a class="muted-link" href="/publier">Publier un combat</a>
				<a class="muted-link" href="/compte/export">Exporter mes données (JSON)</a>
				<a class="muted-link" href="/cgu">Conditions générales</a>
				<form method="POST" action="?/logout"><button class="secondary" type="submit">Se déconnecter</button></form>
			</div>
		</section>
		<section class="panel publish-form">
			<div class="panel-heading-row">
				<h2>
					<GameIcon name="gift" size={28} />Notifications {#if data.unreadNotifications > 0}<span class="sample">
							{data.unreadNotifications} non lue{data.unreadNotifications === 1 ? '' : 's'}
						</span>{/if}
				</h2>
				{#if data.unreadNotifications > 0}
					<form method="POST" action="?/markAllNotificationsRead">
						<button class="secondary" type="submit">Tout marquer comme lu</button>
					</form>
				{/if}
			</div>
			<p class="field-hint">Suis un auteur depuis son profil public pour être prévenu de ses nouveaux combats et des modifications de ses données (hors description).</p>
			{#if data.notifications.length}
				<ul class="notifications-list">
					{#each data.notifications as notification (notification.id)}
						<li class="notification-item" class:unread={!notification.readAt}>
							<div class="notification-copy">
								<span>
									<strong>
										<AuthorLink name={notification.authorName} avatarUrl={notification.authorAvatarUrl} href={notification.authorId ? '/auteurs/' + notification.authorId : null} size="xs" />
									</strong>
									{notification.type === 'new_fight' ? ' a publié un nouveau combat' : ' a modifié ce combat'} :
									{#if notification.fightAvailable && notification.fightId}<a class="muted-link" href={'/combats/' + notification.fightId}>
											{notification.fightTitle}
										</a>{:else}<span>{notification.fightTitle}</span>{/if}
								</span>
								{#if notification.type === 'fight_updated'}<span class="notification-changes">
										{notificationSummary(notification.type, notification.changes)}
									</span>{/if}
								<span class="notification-meta">
									{formatDateTime(notification.createdAt)}{notification.readAt ? ' · Lu' : ''}
								</span>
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
					<p>
						<a class="muted-link" href={`/compte?notifs=${data.nextNotificationsPage}`}> Afficher plus de notifications </a>
					</p>
				{/if}
			{:else}
				<p>Tu n’as pas encore de notification.</p>
			{/if}
		</section>
		<section class="panel publish-form">
			<h2><GameIcon name="royalTofu" size={28} />Auteurs suivis <span class="sample">{data.followedAuthors.length}</span></h2>
			{#if data.followedAuthors.length}
				<ul class="followed-list">
					{#each data.followedAuthors as author (author.id)}
						<li>
							<AuthorLink name={author.name} avatarUrl={author.avatarUrl} href={'/auteurs/' + author.id} size="sm" className="muted-link" />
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
			<h2><GameIcon name="pourpre" size={28} />Mes favoris <span class="sample">{data.favoriteCount}</span></h2>
			<p class="field-hint">
				{data.favoriteCount} combat{data.favoriteCount === 1 ? '' : 's'} favori{data.favoriteCount === 1 ? '' : 's'}
			</p>
			{#if data.favorites.length}
				<div class="fight-list">
					{#each data.favorites as favorite (favorite.id)}
						<div class="fight-row">
							<div class="fight-name">
								<strong>{favorite.title}</strong>
								<span>
									Niveau {favorite.level} · {favorite.turns} tours · {formatDuration(favorite.duration_seconds)} · <FightVersion version={favorite.game_version} />
								</span>
								<FightBadges badges={favorite.badges} />
								{#if favorite.boss_details.some((boss) => boss.image)}
									<span class="boss-thumbs">
										{#each favorite.boss_details as boss (boss.name)}{#if boss.image}<img src={boss.image} alt={boss.name} title={boss.name} width="26" height="26" loading="lazy" use:hideOnError />{/if}{/each}
									</span>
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
			<h2><GameIcon name="feather" size={28} />Modifier mes publications</h2>
			{#if data.publications.length}
				<div class="fight-list">
					{#each data.publications as publication (publication.id)}
						<div class="fight-row">
							<div class="fight-name">
								<strong>
									{publication.title}{#if !publication.published}
										<span class="sample">Masquée</span>{/if}
								</strong>
								<span>
									Niveau {publication.level} · {publication.turns} tours · {formatDuration(publication.duration_seconds)} · <FightVersion version={publication.game_version} /> · {formatPublicationDate(publication.created_at)}
								</span>
								<FightBadges badges={publication.badges} />
								{#if publication.bosses.some((boss) => boss.image)}
									<span class="boss-thumbs">
										{#each publication.bosses as boss (boss.name)}{#if boss.image}<img src={boss.image} alt={boss.name} title={boss.name} width="26" height="26" loading="lazy" use:hideOnError />{/if}{/each}
									</span>
								{/if}
							</div>
							<div class="account-actions">
								{#if publication.published}<a class="muted-link" href={'/combats/' + publication.id}>Voir</a>{/if}
								<a class="header-action" href={'/compte/combats/' + publication.id}>Modifier</a>
								<form
									method="POST"
									action="?/deletePublication"
									onsubmit={(event) => {
										if (!confirm('Supprimer définitivement cette publication ?')) event.preventDefault();
									}}
								>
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
			<h2><GameIcon name="book" size={28} />Mes contributions aux guides <span class="sample">{data.guideContributions.length}</span></h2>
			<p class="field-hint">Conseils et ressources que tu as publiés sur les pages donjon, classe et succès.</p>
			{#if data.guideContributions.length}
				<div class="fight-list">
					{#each data.guideContributions as contribution (contribution.id)}
						<div class="fight-row">
							<div class="fight-name">
								<strong>{contribution.title}</strong>
								<span>{contribution.kind === 'tip' ? 'Conseil' : 'Ressource'} · {contribution.targetLabel} : <a class="muted-link" href={contribution.targetHref}>{contribution.targetId}</a> · {formatDateTime(contribution.createdAt)}</span>
							</div>
							<div class="account-actions">
								<form method="POST" action="?/deleteGuideContribution">
									<input type="hidden" name="id" value={contribution.id} />
									<button class="secondary danger" type="submit" aria-label={`Supprimer ${contribution.title}`}>Supprimer</button>
								</form>
							</div>
						</div>
					{/each}
				</div>
			{:else}
				<p>Tu n’as pas encore publié de conseil ni de ressource.</p>
			{/if}
		</section>
		<section class="panel publish-form" aria-labelledby="sanctions-title">
			<h2 id="sanctions-title"><GameIcon name="shield" size={28} />Sanctions et recours <span class="sample">{data.sanctions.length}</span></h2>
			{#if data.sanctions.length}
				<ul class="sanction-list">
					{#each data.sanctions as sanction (sanction.id)}
						<li class="sanction-item" class:active={sanction.active}>
							<strong>
								{sanction.kindLabel}{#if sanction.active}
									· En cours{/if}
							</strong>
							<span>
								{formatDateTime(sanction.issuedAt)}{#if sanction.kind === 'suspension'}
									{#if sanction.liftedAt}
										· Levée le {formatDateTime(sanction.liftedAt)}
									{:else if sanction.expiresAt}
										· Jusqu’au {formatDateTime(sanction.expiresAt)}
									{:else}
										· Définitive{/if}{/if}
							</span>
							<span>Motif : {sanction.reason}</span>
							{#if sanction.liftReason}<span>Levée : {sanction.liftReason}</span>{/if}
						</li>
					{/each}
				</ul>
			{:else}
				<p class="field-hint">Aucune sanction enregistrée sur ton compte. Les avertissements et suspensions sont conservés dans cet historique.</p>
			{/if}
			<p class="field-hint">
				Pour contester une sanction, demande un réexamen en écrivant à <a class="muted-link" href={`mailto:${LEGAL_CONTACT}?subject=${encodeURIComponent('Recours modération — ' + data.displayName)}`}>{LEGAL_CONTACT}</a> avec ton pseudo et la décision concernée. Consulte aussi les <a class="muted-link" href="/cgu">conditions générales</a> et la
				<a class="muted-link" href="/confidentialite">politique de confidentialité</a>.
			</p>
		</section>
		<section class="panel publish-form danger-zone">
			<h2>Supprimer mon compte</h2>
			<p>
				Enregistre tes captures avant de confirmer. Le retrait des combats est immédiat et définitif. Si le nettoyage reste en attente, confirme de nouveau pour le reprendre. Une fois la suppression terminée, ton profil et tes publications sont supprimés, et tes signalements ainsi que tes contributions sur les combats d’autres auteurs sont anonymisés puis conservés pour la modération. Ton compte
				Discord ou Google n’est pas supprimé.
			</p>
			<form
				class="publish-form"
				method="POST"
				action="?/deleteAccount"
				onsubmit={(event) => {
					if (!confirm('Supprimer définitivement ton compte et toutes tes publications ?')) event.preventDefault();
				}}
			>
				<label>
					<input type="hidden" name="owner" value={data.userId} /> Écris SUPPRIMER pour confirmer<input name="confirmation" type="text" pattern="SUPPRIMER" autocomplete="off" required />
				</label>
				<button class="button danger" type="submit">Supprimer définitivement mon compte</button>
			</form>
		</section>
	</div>
</div>
