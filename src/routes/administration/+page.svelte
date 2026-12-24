<script lang="ts">
	import GameIcon from '#lib/components/GameIcon.svelte';
	import { enhance } from '$app/forms';
	import AdminSupportPanel from '#lib/components/AdminSupportPanel.svelte';
	import AuthorLink from '#lib/components/AuthorLink.svelte';
	import FightVersion from '#lib/components/FightVersion.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { auditActionLabel, auditChangeSummary, auditChanges, auditTableLabel } from '#lib/audit.js';
	import { formatDate, formatDateTime, formatDuration, formatPublicationDate } from '#lib/catalogue.js';
	import { removalStatusLabel, removalTargetLabel, sanctionKindLabel } from '#lib/moderation.js';
	import { reportReasonLabel, reportTargetLabel } from '#lib/reports.js';
	import { untrack } from 'svelte';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	type Table = 'classes' | 'encounters' | 'bosses' | 'achievements';
	type Tab = 'publications' | 'reports' | 'users' | 'removals' | 'catalogue' | 'support' | 'admins' | 'site' | 'audit';
	const tables: { id: Table; label: string }[] = [
		{ id: 'encounters', label: 'Donjons' },
		{ id: 'bosses', label: 'Boss' },
		{ id: 'classes', label: 'Classes' },
		{ id: 'achievements', label: 'Succès' }
	];
	let tab = $state<Tab>(untrack(() => data.tab));
	let selectedTable = $state<Table>('encounters');
	let selectedId = $state('');
	let noticeElement: HTMLParagraphElement | undefined = $state();
	$effect(() => {
		const text = form?.message;
		if (!text || !noticeElement) return;
		noticeElement.scrollIntoView({ block: 'center' });
		noticeElement.focus({ preventScroll: true });
	});
	let entries = $derived(data[selectedTable]);
	let selected = $derived(entries.find((entry) => entry.id === selectedId));
	let promotable = $derived(data.users.filter((user) => !user.admin));
	let moderatable = $derived(data.users.filter((user) => !user.admin && !user.moderator));
	let tabs = $derived(
		data.isAdmin
			? [
					{ id: 'publications' as const, label: `Publications (${data.publicationsTotal})` },
					{ id: 'reports' as const, label: `Signalements (${data.openReports})` },
					{ id: 'users' as const, label: `Utilisateurs (${data.users.length})` },
					{ id: 'removals' as const, label: `Retraits (${data.removalsTotal})` },
					{ id: 'catalogue' as const, label: 'Catalogue' },
					{ id: 'support' as const, label: `Soutenir (${data.supportEntries.length})` },
					{ id: 'admins' as const, label: `Administrateurs (${data.admins.length})` },
					{ id: 'site' as const, label: 'Site' },
					{ id: 'audit' as const, label: `Journal (${data.auditTotal})` }
				]
			: [
					{ id: 'publications' as const, label: `Publications (${data.publicationsTotal})` },
					{ id: 'reports' as const, label: `Signalements (${data.openReports})` },
					{ id: 'users' as const, label: `Utilisateurs (${data.users.length})` },
					{ id: 'removals' as const, label: `Retraits (${data.removalsTotal})` }
				]
	);

	function selectTab(next: Tab, focus = false) {
		tab = next;
		if (focus) requestAnimationFrame(() => document.getElementById('admin-tab-' + next)?.focus());
	}

	function handleTabKeydown(event: KeyboardEvent, index: number) {
		let nextIndex: number;
		if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = (index + 1) % tabs.length;
		else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = (index - 1 + tabs.length) % tabs.length;
		else if (event.key === 'Home') nextIndex = 0;
		else if (event.key === 'End') nextIndex = tabs.length - 1;
		else return;
		event.preventDefault();
		selectTab(tabs[nextIndex].id, true);
	}
</script>

<Seo title="Administration — Dofight" description="Espace d’administration et de modération de Dofight." noindex />
<div class="admin-page">
	<div class="section-heading">
		<div>
			<h1 class="page-heading">{data.isAdmin ? 'Administration' : 'Modération'}</h1>
			<p>
				{data.isAdmin ? 'Gère le catalogue, les publications, les signalements, les comptes et consulte le journal des actions.' : 'Traite les signalements, les demandes de retrait et les sanctions. Les autres réglages sont réservés à l’administration.'}
			</p>
		</div>
	</div>
	{#if form?.message}<p class="notice" role="status" tabindex="-1" bind:this={noticeElement}>{form.message}</p>{/if}
	<div class="auth-tabs admin-tabs" role="tablist" aria-label="Sections d’administration">
		{#each tabs as entry, index (entry.id)}
			<button type="button" role="tab" id={'admin-tab-' + entry.id} aria-selected={tab === entry.id} aria-controls={'admin-panel-' + entry.id} tabindex={tab === entry.id ? 0 : -1} class:current={tab === entry.id} onclick={() => selectTab(entry.id)} onkeydown={(event) => handleTabKeydown(event, index)}>
				{entry.label}
			</button>
		{/each}
	</div>

	<div role="tabpanel" id={'admin-panel-' + tab} aria-labelledby={'admin-tab-' + tab} tabindex="0">
		{#if tab === 'publications'}
			<section class="panel">
				<h2><GameIcon name="feather" size={26} />Publications</h2>
				{#if data.publications.length}
					<div class="fight-list">
						{#each data.publications as publication (publication.id)}
							<div class="fight-row">
								<div class="fight-name">
									<strong>
										{publication.title}{#if publication.openReports}
											<span class="sample">
												{publication.openReports} signalement{publication.openReports === 1 ? '' : 's'}
											</span>{/if}
									</strong>
									<span>
										{#if publication.authorId}<AuthorLink name={publication.authorName} avatarUrl={publication.authorAvatarUrl} size="xs" />{:else}{publication.authorName}{/if} · Niveau {publication.level} · {publication.turns} tours · {formatDuration(publication.durationSeconds)} · <FightVersion version={publication.gameVersion} />
									</span>
									<span>{formatPublicationDate(publication.createdAt)}</span>
								</div>
								<span class="status-pill" class:online={publication.published}>
									{publication.published ? 'En ligne' : 'Masquée'}
								</span>
								<div class="admin-row-actions">
									{#if publication.published}<a class="muted-link" href={'/combats/' + publication.id}>Voir</a>{/if}
									<form method="POST" action="?/moderate" use:enhance>
										<input type="hidden" name="id" value={publication.id} />
										<input type="hidden" name="published" value={publication.published ? 'false' : 'true'} />
										<button class="header-action" type="submit">{publication.published ? 'Masquer' : 'Publier'}</button>
									</form>
									{#if data.isAdmin}
										<a class="muted-link" href={'/compte/combats/' + publication.id}>Modifier</a>
										<form
											method="POST"
											action="?/deleteFight"
											use:enhance
											onsubmit={(event) => {
												if (!confirm('Supprimer définitivement cette publication ?')) event.preventDefault();
											}}
										>
											<input type="hidden" name="id" value={publication.id} />
											<button class="secondary danger" type="submit">Supprimer</button>
										</form>
									{/if}
								</div>
							</div>
						{/each}
					</div>
				{:else}
					<p>Aucune publication.</p>
				{/if}
				{#if data.publicationsTotalPages > 1}
					<nav class="admin-pagination" aria-label="Pagination des publications">
						{#if data.publicationsPage > 1}<a class="muted-link" href={'/administration?tab=publications&pubPage=' + (data.publicationsPage - 1)}> ← Précédent </a>{/if}
						<span>Page {data.publicationsPage} sur {data.publicationsTotalPages}</span>
						{#if data.publicationsPage < data.publicationsTotalPages}<a class="muted-link" href={'/administration?tab=publications&pubPage=' + (data.publicationsPage + 1)}> Suivant → </a>{/if}
					</nav>
				{/if}
			</section>
		{/if}

		{#if tab === 'reports'}
			<section class="panel">
				<h2><GameIcon name="mage" size={26} />Signalements</h2>
				{#if data.reports.length}
					<div class="admin-list">
						{#each data.reports as report (report.id)}
							<article class="admin-row">
								<div class="admin-row-main">
									<strong>
										{report.fightTitle}
										<span class="status-pill" class:online={report.status !== 'open'}>
											{report.status === 'open' ? 'À traiter' : report.status === 'resolved' ? 'Traité' : 'Rejeté'}
										</span>
									</strong>
									<span>
										Cible : {reportTargetLabel(report.targetType)} · {report.targetLabel}{#if report.fightId}
											· combat {report.fightId} {report.fightPublished ? '(en ligne)' : '(masqué)'}{/if}
									</span>
									<span>
										{report.reasons.map((reason) => reportReasonLabel(reason)).join(' · ')} · par {#if report.reporterId}<AuthorLink name={report.reporterName} avatarUrl={report.reporterAvatarUrl} size="xs" />{:else}{report.reporterName}{/if} · {formatDateTime(report.createdAt)}
									</span>
									{#if report.message}<span>« {report.message} »</span>{/if}
								</div>
								<div class="admin-row-actions">
									{#if report.targetUrl}<a class="muted-link" href={report.targetUrl}>Voir la cible</a>{/if}
									{#if report.status === 'open'}
										{#if report.removable}
											<form
												method="POST"
												action="?/removeReportedContent"
												use:enhance
												onsubmit={(event) => {
													if (!confirm('Retirer ce contenu signalé et traiter les signalements associés ?')) event.preventDefault();
												}}
											>
												<input type="hidden" name="id" value={report.id} />
												<button class="secondary danger" type="submit">Retirer le contenu</button>
											</form>
										{/if}
										<form method="POST" action="?/resolveReport" use:enhance>
											<input type="hidden" name="id" value={report.id} />
											<input type="hidden" name="status" value="resolved" />
											<button class="header-action" type="submit">Marquer traité</button>
										</form>
										<form method="POST" action="?/resolveReport" use:enhance>
											<input type="hidden" name="id" value={report.id} />
											<input type="hidden" name="status" value="dismissed" />
											<button class="secondary" type="submit">Rejeter</button>
										</form>
									{/if}
								</div>
							</article>
						{/each}
					</div>
				{:else}
					<p>Aucun signalement.</p>
				{/if}
				{#if data.reportsTotalPages > 1}
					<nav class="admin-pagination" aria-label="Pagination des signalements">
						{#if data.reportsPage > 1}<a class="muted-link" href={'/administration?tab=reports&reportPage=' + (data.reportsPage - 1)}> ← Précédent </a>{/if}
						<span>Page {data.reportsPage} sur {data.reportsTotalPages}</span>
						{#if data.reportsPage < data.reportsTotalPages}<a class="muted-link" href={'/administration?tab=reports&reportPage=' + (data.reportsPage + 1)}> Suivant → </a>{/if}
					</nav>
				{/if}
			</section>
		{/if}

		{#if tab === 'users'}
			<section class="panel">
				<h2><GameIcon name="tofu" size={26} />Utilisateurs</h2>
				<p class="field-hint">Les avertissements et suspensions temporaires sont journalisés. Les bannissements définitifs et les comptes de l’équipe sont réservés à l’administration. Chaque compte peut consulter son historique et contester via le contact public.</p>
				{#if data.users.length}
					<div class="admin-list">
						{#each data.users as user (user.id)}
							<article class="admin-row">
								<div class="admin-row-main">
									<strong>
										<AuthorLink name={user.displayName || 'Sans pseudo'} avatarUrl={user.avatarUrl} size="sm" />{#if user.admin}
											<span class="status-pill online">Admin</span>{/if}{#if user.moderator}
											<span class="status-pill online">Modérateur</span>{/if}{#if user.banned}
											<span class="status-pill">Suspendu</span>{/if}
									</strong>
									<span>
										{user.publications} publication{user.publications === 1 ? '' : 's'} · inscrit le {formatDate(user.createdAt)}
									</span>
									<span class="admin-meta">{user.id}</span>
									{#if user.banned}<span>Motif : {user.banned.reason || 'non précisé'}</span>{/if}
									{#if user.sanctions.length}
										<details class="audit-details">
											<summary>Historique des sanctions ({user.sanctions.length})</summary>
											<ul class="audit-changes">
												{#each user.sanctions as sanction (sanction.id)}
													<li>
														<strong>{sanctionKindLabel(sanction.kind)}</strong> · {formatDateTime(sanction.issuedAt)} · {sanction.reason}
														{#if sanction.expiresAt}
															· fin {formatDateTime(sanction.expiresAt)}{/if}
														{#if sanction.liftedAt}
															· levée {formatDateTime(sanction.liftedAt)}{#if sanction.liftReason}
																({sanction.liftReason}){/if}{/if}
													</li>
												{/each}
											</ul>
										</details>
									{/if}
								</div>
								<div class="admin-row-actions">
									{#if user.banned}
										<form method="POST" action="?/liftSanction" use:enhance>
											<input type="hidden" name="user_id" value={user.id} />
											<button class="header-action" type="submit">Réactiver</button>
										</form>
									{/if}
									<details>
										<summary>Avertir</summary>
										<form class="admin-row-actions" method="POST" action="?/warnUser" use:enhance>
											<input type="hidden" name="user_id" value={user.id} />
											<input name="reason" minlength="3" maxlength="500" required placeholder="Motif de l’avertissement" aria-label={'Motif de l’avertissement pour ' + (user.displayName || user.id)} />
											<button class="secondary" type="submit">Envoyer l’avertissement</button>
										</form>
									</details>
									<details>
										<summary>Suspendre</summary>
										<form class="admin-row-actions" method="POST" action="?/suspendUser" use:enhance>
											<input type="hidden" name="user_id" value={user.id} />
											<input name="reason" minlength="3" maxlength="500" required placeholder="Motif de la suspension" aria-label={'Motif de la suspension pour ' + (user.displayName || user.id)} />
											<select name="days" aria-label={'Durée de la suspension pour ' + (user.displayName || user.id)}>
												<option value="1">1 jour</option>
												<option value="3">3 jours</option>
												<option value="7" selected>7 jours</option>
												<option value="14">14 jours</option>
												<option value="30">30 jours</option>
												<option value="90">90 jours</option>
											</select>
											<button class="secondary danger" type="submit">Suspendre temporairement</button>
										</form>
									</details>
									{#if data.isAdmin}
										<details>
											<summary>Bannir définitivement</summary>
											<form class="admin-row-actions" method="POST" action="?/banUser" use:enhance>
												<input type="hidden" name="user_id" value={user.id} />
												<input name="reason" minlength="3" maxlength="500" required placeholder="Motif du bannissement" aria-label={'Motif du bannissement pour ' + (user.displayName || user.id)} />
												<button class="secondary danger" type="submit">Bannir définitivement</button>
											</form>
										</details>
									{/if}
								</div>
							</article>
						{/each}
					</div>
				{:else}
					<p>Aucun profil.</p>
				{/if}
			</section>
		{/if}

		{#if tab === 'removals'}
			<section class="panel">
				<h2><GameIcon name="scroll" size={26} />Demandes de retrait</h2>
				<p class="field-hint">Demandes envoyées sans compte depuis <a class="muted-link" href="/retrait-contenu">/retrait-contenu</a>. Les coordonnées sont visibles par l’équipe de modération uniquement et purgées après traitement.</p>
				{#if data.removalRequests.length}
					<div class="admin-list">
						{#each data.removalRequests as request (request.id)}
							<article class="admin-row">
								<div class="admin-row-main">
									<strong>
										{request.targetLabel}
										<span class="status-pill" class:online={request.status !== 'open'}>{removalStatusLabel(request.status)}</span>
									</strong>
									<span>
										{request.requesterName} · <a class="muted-link" href={'mailto:' + request.requesterEmail}>{request.requesterEmail}</a> · {formatDateTime(request.createdAt)}
									</span>
									<span>Type : {removalTargetLabel(request.targetType)}</span>
									<span>« {request.message} »</span>
									{#if request.targetUrl}<span><a class="muted-link" href={request.targetUrl} target="_blank" rel="noopener noreferrer ugc nofollow">Ouvrir le contenu signalé ↗</a></span>{/if}
									{#if request.handledAt}
										<span class="admin-meta">
											Traitée le {formatDateTime(request.handledAt)}{#if request.handledBy}
												par {request.handledBy}{/if}{#if request.handlingNote}
												· {request.handlingNote}{/if}
										</span>
									{/if}
								</div>
								{#if request.status === 'open'}
									<form class="admin-row-actions" method="POST" action="?/resolveRemovalRequest" use:enhance>
										<input type="hidden" name="id" value={request.id} />
										<label class="sr-only" for={'removal-note-' + request.id}>Note interne</label>
										<input id={'removal-note-' + request.id} name="note" maxlength="1000" placeholder="Note interne (facultative)" />
										<button class="header-action" type="submit" name="status" value="resolved">Marquer traitée</button>
										<button class="secondary" type="submit" name="status" value="dismissed">Rejeter</button>
									</form>
								{/if}
							</article>
						{/each}
					</div>
				{:else}
					<p>Aucune demande de retrait.</p>
				{/if}
				{#if data.removalsTotalPages > 1}
					<nav class="admin-pagination" aria-label="Pagination des demandes de retrait">
						{#if data.removalsPage > 1}<a class="muted-link" href={'/administration?tab=removals&removalPage=' + (data.removalsPage - 1)}> ← Précédent </a>{/if}
						<span>Page {data.removalsPage} sur {data.removalsTotalPages}</span>
						{#if data.removalsPage < data.removalsTotalPages}<a class="muted-link" href={'/administration?tab=removals&removalPage=' + (data.removalsPage + 1)}> Suivant → </a>{/if}
					</nav>
				{/if}
			</section>
		{/if}

		{#if data.isAdmin && tab === 'catalogue'}
			<div class="detail-grid">
				<section class="panel publish-form">
					<div class="auth-tabs">
						{#each tables as entry (entry.id)}<button
								type="button"
								class:current={selectedTable === entry.id}
								onclick={() => {
									selectedTable = entry.id;
									selectedId = '';
								}}
							>
								{entry.label}
							</button>{/each}
					</div>
					<label>
						Entrée<select bind:value={selectedId}>
							<option value="">Nouvelle entrée</option>{#each entries as entry (entry.id)}<option value={entry.id}>
									{'title' in entry ? entry.title : entry.name}
								</option>{/each}
						</select>
					</label>
					{#key selectedTable + '/' + selectedId}
						<form class="publish-form" method="POST" action="?/save" use:enhance>
							<input type="hidden" name="table" value={selectedTable} />
							<label>
								Identifiant<input name="id" value={selected?.id ?? ''} readonly={Boolean(selected)} pattern="[a-z0-9-]+" maxlength="100" required placeholder="nom-en-minuscules" />
							</label>
							<label>
								Nom<input name="name" value={selected ? ('title' in selected ? selected.title : selected.name) : ''} required maxlength={selectedTable === 'classes' ? 80 : 160} />
							</label>
							{#if selectedTable !== 'encounters'}
								<label>
									URL de l’image<input name="image" type="url" value={selected && 'image' in selected ? (selected.image ?? '') : ''} maxlength="500" placeholder="https://api.dofindex.com/..." />
								</label>
								<p class="field-hint">Hôtes autorisés en HTTPS : api.dofindex.com, *.supabase.co et *.googleusercontent.com.</p>
							{/if}
							{#if selectedTable === 'encounters'}
								<label>
									Niveau<input name="level" type="number" min="1" max="200" value={selected && 'level' in selected ? selected.level : 200} required />
								</label>
							{:else if selectedTable === 'bosses' || selectedTable === 'achievements'}
								<label>
									Donjon associé<select name="encounter_id" required value={selected && 'encounter_id' in selected ? selected.encounter_id : ''}>
										<option value=""> Choisir un donjon </option>{#each data.encounters as encounter (encounter.id)}<option value={encounter.id}>
												{encounter.title}
											</option>{/each}
									</select>
								</label>
							{/if}
							<button class="button" type="submit">Enregistrer</button>
						</form>
					{/key}
					{#if selected}
						<form
							method="POST"
							action="?/remove"
							use:enhance
							onsubmit={(event) => {
								if (!confirm('Supprimer cette entrée du catalogue ?')) event.preventDefault();
							}}
						>
							<input type="hidden" name="table" value={selectedTable} />
							<input type="hidden" name="id" value={selected.id} />
							<button class="secondary" type="submit">Supprimer cette entrée</button>
						</form>
					{/if}
					<p class="field-hint">Chaque modification du catalogue est inscrite dans le journal. Les combats publiés se modèrent dans l’onglet Publications.</p>
				</section>
				<section class="panel">
					<h2><GameIcon name="book" size={26} />Références disponibles</h2>
					<dl>
						{#each tables as entry (entry.id)}<dt>{entry.label}</dt>
							<dd>{data[entry.id].length}</dd>{/each}
					</dl>
				</section>
			</div>
		{/if}

		{#if data.isAdmin && tab === 'support'}
			<AdminSupportPanel status={data.adsenseStatus} entries={data.supportEntries} />
		{/if}

		{#if data.isAdmin && tab === 'admins'}
			<section class="panel publish-form">
				<h2><GameIcon name="shield" size={26} />Administrateurs</h2>
				<div class="admin-list">
					{#each data.admins as admin (admin.id)}
						<article class="admin-row">
							<div class="admin-row-main">
								<strong><AuthorLink name={admin.name} avatarUrl={admin.avatarUrl} size="sm" /></strong>
								<span class="admin-meta">{admin.id}</span>
							</div>
							<div class="admin-row-actions">
								<form
									method="POST"
									action="?/removeAdmin"
									use:enhance
									onsubmit={(event) => {
										if (!confirm('Retirer cet accès administrateur ?')) event.preventDefault();
									}}
								>
									<input type="hidden" name="user_id" value={admin.id} />
									<button class="secondary danger" type="submit">Retirer l’accès</button>
								</form>
							</div>
						</article>
					{/each}
				</div>
				<form class="publish-form" method="POST" action="?/addAdmin" use:enhance>
					<label>
						Ajouter un administrateur<select name="user_id" required>
							<option value="">Choisir un utilisateur</option>{#each promotable as user (user.id)}<option value={user.id}>
									{user.displayName || user.id} ({user.publications} publication{user.publications === 1 ? '' : 's'})
								</option>{/each}
						</select>
					</label>
					<button class="button" type="submit">Ajouter comme administrateur</button>
				</form>
				<h3>Modérateurs</h3>
				<p class="field-hint">Un modérateur peut traiter les signalements, retirer les contenus signalés, envoyer un avertissement, suspendre temporairement un compte jusqu’à 365 jours et traiter les demandes de retrait. Il ne peut pas modifier le catalogue, les administrateurs, les réglages du site, le soutien, ni consulter le journal.</p>
				<div class="admin-list">
					{#each data.moderators as moderator (moderator.id)}
						<article class="admin-row">
							<div class="admin-row-main">
								<strong><AuthorLink name={moderator.name} avatarUrl={moderator.avatarUrl} size="sm" /></strong>
								<span class="admin-meta">{moderator.id}</span>
							</div>
							<div class="admin-row-actions">
								<form
									method="POST"
									action="?/removeModerator"
									use:enhance
									onsubmit={(event) => {
										if (!confirm('Retirer ce rôle de modérateur ?')) event.preventDefault();
									}}
								>
									<input type="hidden" name="user_id" value={moderator.id} />
									<button class="secondary danger" type="submit">Retirer le rôle</button>
								</form>
							</div>
						</article>
					{/each}
				</div>
				<form class="publish-form" method="POST" action="?/addModerator" use:enhance>
					<label>
						Ajouter un modérateur<select name="user_id" required>
							<option value="">Choisir un utilisateur</option>{#each moderatable as user (user.id)}<option value={user.id}>
									{user.displayName || user.id} ({user.publications} publication{user.publications === 1 ? '' : 's'})
								</option>{/each}
						</select>
					</label>
					<button class="button" type="submit">Ajouter comme modérateur</button>
				</form>
			</section>
		{/if}

		{#if data.isAdmin && tab === 'site'}
			<section class="panel publish-form">
				<h2><GameIcon name="shield" size={26} />Site : message et maintenance</h2>
				<p class="field-hint">
					Le message global s’affiche en haut de toutes les pages. Le mode lecture seule bloque les écritures des comptes sans fermer la consultation. La maintenance complète ferme le site à tous, sauf à l’administration et à <code>/api/health</code>. Les administrateurs gardent l’accès pour rétablir le service.
				</p>
				<form class="publish-form" method="POST" action="?/saveSiteSettings" use:enhance>
					<label>
						Message global (500 caractères max.)<textarea name="message" rows="3" maxlength="500" value={data.siteSettings.message}></textarea>
					</label>
					<label>
						Mode de fonctionnement<select name="mode" value={data.siteSettings.mode}>
							<option value="normal">Normal</option>
							<option value="read_only">Lecture seule</option>
							<option value="full">Maintenance complète</option>
						</select>
					</label>
					<label class="checkbox-row">
						<input type="checkbox" name="suspendSignups" checked={data.siteSettings.suspendSignups} /><span>Suspendre les inscriptions</span>
					</label>
					<label class="checkbox-row">
						<input type="checkbox" name="suspendPublications" checked={data.siteSettings.suspendPublications} /><span>Suspendre les publications</span>
					</label>
					<label class="checkbox-row">
						<input type="checkbox" name="suspendScreenshots" checked={data.siteSettings.suspendScreenshots} /><span>Suspendre les captures d’écran</span>
					</label>
					<label class="checkbox-row">
						<input type="checkbox" name="suspendAds" checked={data.siteSettings.suspendAds} /><span>Suspendre les annonces</span>
					</label>
					<button class="button" type="submit">Enregistrer les réglages</button>
				</form>
			</section>
		{/if}

		{#if data.isAdmin && tab === 'audit'}
			<section class="panel">
				<h2><GameIcon name="scroll" size={26} />Journal des modifications</h2>
				{#if data.audit.length}
					<div class="admin-list">
						{#each data.audit as entry (entry.id)}
							{@const changes = auditChanges(entry.details)}
							<article class="admin-row">
								<div class="admin-row-main">
									<strong>{auditActionLabel(entry.action)} · {auditTableLabel(entry.tableName)}</strong>
									<span>
										{#if entry.adminId}<AuthorLink name={entry.adminName} avatarUrl={entry.adminAvatarUrl} size="xs" />{:else}{entry.adminName}{/if} · {formatDateTime(entry.createdAt)}{#if entry.rowLabel}
											· {entry.rowLabel}{/if}
									</span>
									{#if changes.length}
										<details class="audit-details">
											<summary>{auditChangeSummary(changes)}</summary>
											<ul class="audit-changes">
												{#each changes as change (change.field)}<li><strong>{change.label}</strong> : {change.text}</li>{/each}
											</ul>
										</details>
									{:else}
										<span class="admin-meta">Aucun détail</span>
									{/if}
								</div>
							</article>
						{/each}
					</div>
				{:else}
					<p>Aucune modification enregistrée.</p>
				{/if}
				{#if data.auditTotalPages > 1}
					<nav class="admin-pagination" aria-label="Pagination du journal">
						{#if data.auditPage > 1}<a class="muted-link" href={'/administration?tab=audit&auditPage=' + (data.auditPage - 1)}> ← Précédent </a>{/if}
						<span>Page {data.auditPage} sur {data.auditTotalPages}</span>
						{#if data.auditPage < data.auditTotalPages}<a class="muted-link" href={'/administration?tab=audit&auditPage=' + (data.auditPage + 1)}> Suivant → </a>{/if}
					</nav>
				{/if}
			</section>
		{/if}
	</div>
</div>
