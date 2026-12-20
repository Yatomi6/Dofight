<script lang="ts">
	import { enhance } from '$app/forms';
	import AuthorLink from '#lib/components/AuthorLink.svelte';
	import FightVersion from '#lib/components/FightVersion.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { formatDate, formatDateTime, formatDuration, formatPublicationDate } from '#lib/catalogue.js';
	import { reportReasonLabel } from '#lib/reports.js';
	import { SUPPORT_ADSENSE_CLIENT_MAX, SUPPORT_ADSENSE_SLOT_MAX, SUPPORT_DESCRIPTION_MAX, SUPPORT_EMBED_URL_MAX, SUPPORT_ENTRY_LIMIT, SUPPORT_TITLE_MAX, SUPPORT_URL_MAX } from '#lib/support.js';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	type Table = 'classes' | 'encounters' | 'bosses' | 'achievements';
	type Tab = 'publications' | 'reports' | 'users' | 'catalogue' | 'support' | 'admins' | 'audit';
	let supportSelectedId = $state('');
	let supportKind = $state<'link' | 'ad'>('link');
	let supportFormat = $state<'iframe' | 'banner' | 'adsense'>('banner');
	let supportFormVersion = $state(0);
	let selectedSupport = $derived(data.supportEntries.find((entry) => entry.id === supportSelectedId));
	const tables: { id: Table; label: string }[] = [
		{ id: 'encounters', label: 'Combats' },
		{ id: 'bosses', label: 'Boss' },
		{ id: 'classes', label: 'Classes' },
		{ id: 'achievements', label: 'Succès' }
	];
	let tab = $state<Tab>('publications');
	let selectedTable = $state<Table>('encounters');
	let selectedId = $state('');
	let entries = $derived(data[selectedTable]);
	let selected = $derived(entries.find((entry) => entry.id === selectedId));
	let promotable = $derived(data.users.filter((user) => !user.admin));
	let tabs = $derived([
		{ id: 'publications' as const, label: `Publications (${data.publications.length})` },
		{ id: 'reports' as const, label: `Signalements (${data.openReports})` },
		{ id: 'users' as const, label: `Utilisateurs (${data.users.length})` },
		{ id: 'catalogue' as const, label: 'Catalogue' },
		{ id: 'support' as const, label: `Soutenir (${data.supportEntries.length})` },
		{ id: 'admins' as const, label: `Administrateurs (${data.admins.length})` },
		{ id: 'audit' as const, label: `Journal (${data.audit.length})` }
	]);

	function selectTab(next: Tab, focus = false) {
		tab = next;
		if (focus) requestAnimationFrame(() => document.getElementById('admin-tab-' + next)?.focus());
	}

	function chooseSupport(id: string) {
		supportSelectedId = id;
		const entry = data.supportEntries.find((item) => item.id === id);
		supportKind = entry?.kind ?? 'link';
		supportFormat = entry?.kind === 'ad' ? (entry.adsenseClient ? 'adsense' : entry.embedUrl ? 'iframe' : 'banner') : 'banner';
	}

	function handleTabKeydown(event: KeyboardEvent, index: number) {
		let nextIndex = index;
		if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = (index + 1) % tabs.length;
		else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = (index - 1 + tabs.length) % tabs.length;
		else if (event.key === 'Home') nextIndex = 0;
		else if (event.key === 'End') nextIndex = tabs.length - 1;
		else return;
		event.preventDefault();
		selectTab(tabs[nextIndex].id, true);
	}
</script>
<Seo title="Administration — Dofight" description="Espace d’administration de Dofight." noindex />
<div class="admin-page">
	<div class="section-heading">
		<div>
			<h1 class="page-heading">Administration</h1>
			<p>Gère le catalogue, les publications, les signalements, les comptes et consulte le journal des actions.</p>
		</div>
	</div>
	{#if form?.message}<p class="notice" role="status">{form.message}</p>{/if}
	<div class="auth-tabs admin-tabs" role="tablist" aria-label="Sections d’administration">
		{#each tabs as entry, index (entry.id)}
			<button type="button" role="tab" id={'admin-tab-' + entry.id}
				aria-selected={tab === entry.id} aria-controls={'admin-panel-' + entry.id}
				tabindex={tab === entry.id ? 0 : -1} class:current={tab === entry.id}
				onclick={() => selectTab(entry.id)} onkeydown={(event) => handleTabKeydown(event, index)}>{entry.label}</button>
		{/each}
	</div>

	<div role="tabpanel" id={'admin-panel-' + tab} aria-labelledby={'admin-tab-' + tab} tabindex="0">
	{#if tab === 'publications'}
		<section class="panel">
			<h2>Publications</h2>
			{#if data.publications.length}
				<div class="fight-list">
					{#each data.publications as publication (publication.id)}
						<div class="fight-row">
							<div class="fight-name">
								<strong>{publication.title}{#if publication.openReports} <span class="sample">{publication.openReports} signalement{publication.openReports === 1 ? '' : 's'}</span>{/if}</strong>
								<span>{#if publication.authorId}<AuthorLink name={publication.authorName} avatarUrl={publication.authorAvatarUrl} size="xs" />{:else}{publication.authorName}{/if} · Niveau {publication.level} · {publication.turns} tours · {formatDuration(publication.durationSeconds)} · <FightVersion version={publication.gameVersion} /></span>
								<span>{formatPublicationDate(publication.createdAt)}</span>
							</div>
							<span class="status-pill" class:online={publication.published}>{publication.published ? 'En ligne' : 'Masquée'}</span>
							<div class="admin-row-actions">
								{#if publication.published}<a class="muted-link" href={'/combats/' + publication.id}>Voir</a>{/if}
								<form method="POST" action="?/moderate" use:enhance>
									<input type="hidden" name="id" value={publication.id} />
									<input type="hidden" name="published" value={publication.published ? 'false' : 'true'} />
									<button class="header-action" type="submit">{publication.published ? 'Masquer' : 'Publier'}</button>
								</form>
								<a class="muted-link" href={'/compte/combats/' + publication.id}>Modifier</a>
								<form method="POST" action="?/deleteFight" use:enhance onsubmit={(event) => { if (!confirm('Supprimer définitivement cette publication ?')) event.preventDefault(); }}>
									<input type="hidden" name="id" value={publication.id} />
									<button class="secondary danger" type="submit">Supprimer</button>
								</form>
							</div>
						</div>
					{/each}
				</div>
			{:else}
				<p>Aucune publication.</p>
			{/if}
		</section>
	{/if}

	{#if tab === 'reports'}
		<section class="panel">
			<h2>Signalements</h2>
			{#if data.reports.length}
				<div class="admin-list">
					{#each data.reports as report (report.id)}
						<article class="admin-row">
							<div class="admin-row-main">
								<strong>{report.fightTitle} <span class="status-pill" class:online={report.status !== 'open'}>{report.status === 'open' ? 'À traiter' : report.status === 'resolved' ? 'Traité' : 'Rejeté'}</span></strong>
								<span>{report.reasons.map((reason) => reportReasonLabel(reason)).join(' · ')} · par {#if report.reporterId}<AuthorLink name={report.reporterName} avatarUrl={report.reporterAvatarUrl} size="xs" />{:else}{report.reporterName}{/if} · {formatDateTime(report.createdAt)}</span>
								{#if report.message}<span>« {report.message} »</span>{/if}
								<span class="admin-meta">Combat : {report.fightId}{report.fightPublished ? ' (en ligne)' : ' (masqué)'}</span>
							</div>
							<div class="admin-row-actions">
								{#if report.fightPublished}<a class="muted-link" href={'/combats/' + report.fightId}>Voir</a>{/if}
								{#if report.status === 'open'}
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
		</section>
	{/if}

	{#if tab === 'users'}
		<section class="panel">
			<h2>Utilisateurs</h2>
			{#if data.users.length}
				<div class="admin-list">
					{#each data.users as user (user.id)}
						<article class="admin-row">
							<div class="admin-row-main">
								<strong><AuthorLink name={user.displayName || 'Sans pseudo'} avatarUrl={user.avatarUrl} size="sm" />{#if user.admin} <span class="status-pill online">Admin</span>{/if}{#if user.banned} <span class="status-pill">Suspendu</span>{/if}</strong>
								<span>{user.publications} publication{user.publications === 1 ? '' : 's'} · inscrit le {formatDate(user.createdAt)}</span>
								<span class="admin-meta">{user.id}</span>
								{#if user.banned}<span>Motif : {user.banned.reason || 'non précisé'}</span>{/if}
							</div>
							<div class="admin-row-actions">
								{#if user.banned}
									<form method="POST" action="?/unbanUser" use:enhance>
										<input type="hidden" name="user_id" value={user.id} />
										<button class="header-action" type="submit">Réactiver</button>
									</form>
								{:else}
									<form method="POST" action="?/banUser" use:enhance>
										<input type="hidden" name="user_id" value={user.id} />
										<input name="reason" maxlength="500" placeholder="Motif de la suspension" aria-label={'Motif de suspension de ' + (user.displayName || user.id)} />
										<button class="secondary danger" type="submit">Suspendre</button>
									</form>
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

	{#if tab === 'catalogue'}
		<div class="detail-grid">
			<section class="panel publish-form">
				<div class="auth-tabs">{#each tables as entry}<button type="button" class:current={selectedTable === entry.id} onclick={() => { selectedTable = entry.id; selectedId = ''; }}>{entry.label}</button>{/each}</div>
				<label>Entrée<select bind:value={selectedId}><option value="">Nouvelle entrée</option>{#each entries as entry}<option value={entry.id}>{'title' in entry ? entry.title : entry.name}</option>{/each}</select></label>
				{#key selectedTable + '/' + selectedId}
					<form class="publish-form" method="POST" action="?/save" use:enhance>
						<input type="hidden" name="table" value={selectedTable} />
						<label>Identifiant<input name="id" value={selected?.id ?? ''} readonly={Boolean(selected)} pattern="[a-z0-9-]+" maxlength="100" required placeholder="nom-en-minuscules" /></label>
						<label>Nom<input name="name" value={selected ? ('title' in selected ? selected.title : selected.name) : ''} required maxlength={selectedTable === 'classes' ? 80 : 160} /></label>
						{#if selectedTable !== 'encounters'}
							<label>URL de l’image<input name="image" type="url" value={selected && 'image' in selected ? selected.image ?? '' : ''} maxlength="500" placeholder="https://api.dofindex.com/..." /></label>
						{/if}
						{#if selectedTable === 'encounters'}
							<label>Niveau<input name="level" type="number" min="1" max="200" value={selected && 'level' in selected ? selected.level : 200} required /></label>
						{:else if selectedTable === 'bosses' || selectedTable === 'achievements'}
							<label>Combat associé<select name="encounter_id" required value={selected && 'encounter_id' in selected ? selected.encounter_id : ''}><option value="">Choisir un combat</option>{#each data.encounters as encounter}<option value={encounter.id}>{encounter.title}</option>{/each}</select></label>
						{/if}
						<button class="button" type="submit">Enregistrer</button>
					</form>
				{/key}
				{#if selected}
					<form method="POST" action="?/remove" use:enhance onsubmit={(event) => { if (!confirm('Supprimer cette entrée du catalogue ?')) event.preventDefault(); }}>
						<input type="hidden" name="table" value={selectedTable} />
						<input type="hidden" name="id" value={selected.id} />
						<button class="secondary" type="submit">Supprimer cette entrée</button>
					</form>
				{/if}
				<p class="field-hint">Chaque modification du catalogue est inscrite dans le journal.</p>
			</section>
			<section class="panel">
				<h2>Références disponibles</h2>
				<dl>{#each tables as entry}<dt>{entry.label}</dt><dd>{data[entry.id].length}</dd>{/each}</dl>
			</section>
		</div>
	{/if}

	{#if tab === 'support'}
		<div class="detail-grid">
			<section class="panel publish-form">
				<h2>Page Soutenir Dofight</h2>
				<p class="field-hint">Ces contenus s’affichent uniquement sur <a class="muted-link" href="/soutenir" target="_blank">/soutenir</a>. Les publicités ne se chargent qu’après l’accord du visiteur. Toutes les URL doivent être en https, et la page accepte jusqu’à {SUPPORT_ENTRY_LIMIT} entrées.</p>
				<label>Entrée de soutien<select value={supportSelectedId} onchange={(event) => chooseSupport((event.currentTarget as HTMLSelectElement).value)}><option value="">Nouvelle entrée</option>{#each data.supportEntries as entry (entry.id)}<option value={entry.id}>{entry.kind === 'link' ? 'Lien' : entry.adsenseClient ? 'Publicité AdSense' : entry.embedUrl ? 'Publicité iframe' : 'Publicité bannière'} — {entry.title}{entry.active ? '' : ' (masqué)'}</option>{/each}</select></label>
				<form class="publish-form" method="POST" action="?/saveSupport" use:enhance={() => async ({ result, update }) => {
					await update({ reset: false });
					if (result.type === 'success') supportFormVersion += 1;
				}}>
					{#if supportSelectedId}<input type="hidden" name="id" value={supportSelectedId} />{/if}
					<label>Type<select name="kind" bind:value={supportKind}><option value="link">Lien de cagnotte ou de soutien</option><option value="ad">Publicité</option></select></label>
					{#if supportKind === 'ad'}
						<label>Format publicitaire<select bind:value={supportFormat}><option value="banner">Bannière cliquable (URL cible + image)</option><option value="iframe">Iframe d’un réseau publicitaire (URL d’iframe)</option><option value="adsense">Google AdSense (script)</option></select></label>
					{/if}
					{#key supportSelectedId + '/' + supportKind + '/' + supportFormat + '/' + supportFormVersion}
						<label>Titre<input name="title" value={selectedSupport?.title ?? ''} maxlength={SUPPORT_TITLE_MAX} required placeholder={supportKind === 'ad' ? 'Ex. : Partenaire Dofight' : 'Ex. : Cagnotte Dofight'} /></label>
						<label>Description<textarea name="description" maxlength={SUPPORT_DESCRIPTION_MAX} rows="3" placeholder="Texte court affiché sous le titre (facultatif)">{selectedSupport?.description ?? ''}</textarea></label>
						{#if supportKind === 'link'}
							<label>URL du lien<input name="url" type="url" value={selectedSupport?.kind === 'link' ? selectedSupport.url ?? '' : ''} maxlength={SUPPORT_URL_MAX} required placeholder="https://exemple.fr/cagnotte" /></label>
						{:else if supportFormat === 'iframe'}
							<label>URL de l’iframe publicitaire<input name="embedUrl" type="url" value={selectedSupport?.kind === 'ad' ? selectedSupport.embedUrl ?? '' : ''} maxlength={SUPPORT_EMBED_URL_MAX} required placeholder="https://reseau-publicitaire.example/emplacement" /></label>
						{:else if supportFormat === 'adsense'}
							<label>Identifiant éditeur AdSense<input name="adsenseClient" value={selectedSupport?.kind === 'ad' ? selectedSupport.adsenseClient ?? '' : ''} maxlength={SUPPORT_ADSENSE_CLIENT_MAX} required pattern={'ca-pub-[0-9]{16}'} placeholder="ca-pub-1234567890123456" /></label>
							<label>Identifiant d’emplacement AdSense<input name="adsenseSlot" value={selectedSupport?.kind === 'ad' ? selectedSupport.adsenseSlot ?? '' : ''} maxlength={SUPPORT_ADSENSE_SLOT_MAX} required pattern={'[0-9]{6,20}'} inputmode="numeric" placeholder="1234567890" /></label>
							<p class="field-hint">Colle l’identifiant éditeur et l’identifiant d’emplacement fournis par Google AdSense. Le script n’est chargé que sur /soutenir, après accord du visiteur.</p>
						{:else}
							<label>URL cible de la bannière<input name="url" type="url" value={selectedSupport?.kind === 'ad' ? selectedSupport.url ?? '' : ''} maxlength={SUPPORT_URL_MAX} required placeholder="https://partenaire.example" /></label>
							<label>URL de l’image de la bannière<input name="imageUrl" type="url" value={selectedSupport?.kind === 'ad' ? selectedSupport.imageUrl ?? '' : ''} maxlength={SUPPORT_URL_MAX} required placeholder="https://partenaire.example/banniere.png" /></label>
						{/if}
						<label class="checkbox-row"><input type="checkbox" name="active" checked={selectedSupport?.active ?? true} /><span>Actif (visible sur /soutenir)</span></label>
						<label>Ordre d’affichage<input name="sortOrder" type="number" min="-1000" max="1000" value={selectedSupport?.sortOrder ?? 0} /></label>
						<button class="button" type="submit">Enregistrer l’entrée</button>
					{/key}
				</form>
				{#if selectedSupport}
					<form method="POST" action="?/removeSupport" use:enhance={() => async ({ result, update }) => {
						await update({ reset: false });
						if (result.type === 'success') { supportSelectedId = ''; supportKind = 'link'; supportFormat = 'banner'; supportFormVersion += 1; }
					}} onsubmit={(event) => { if (!confirm('Supprimer cette entrée de soutien ?')) event.preventDefault(); }}>
						<input type="hidden" name="id" value={selectedSupport.id} />
						<button class="secondary danger" type="submit">Supprimer cette entrée</button>
					</form>
				{/if}
			</section>
			<section class="panel">
				<h2>Entrées enregistrées</h2>
				{#if data.supportEntries.length}
					<div class="admin-list">
						{#each data.supportEntries as entry (entry.id)}
							<article class="admin-row">
								<div class="admin-row-main">
									<strong>{entry.title} <span class="status-pill" class:online={entry.active}>{entry.active ? 'Actif' : 'Masqué'}</span></strong>
									<span>{entry.kind === 'link' ? 'Lien de soutien' : entry.adsenseClient ? 'Publicité Google AdSense' : entry.embedUrl ? 'Publicité (iframe)' : 'Publicité (bannière)'} · ordre {entry.sortOrder}</span>
									{#if entry.description}<span>{entry.description}</span>{/if}
									<span class="admin-meta">{entry.kind === 'link' ? entry.url : entry.adsenseClient ? `${entry.adsenseClient} · ${entry.adsenseSlot ?? ''}` : entry.embedUrl ?? `${entry.url ?? ''} · ${entry.imageUrl ?? ''}`}</span>
								</div>
								<div class="admin-row-actions">
									<button class="secondary" type="button" onclick={() => chooseSupport(entry.id)}>Modifier</button>
								</div>
							</article>
						{/each}
					</div>
				{:else}
					<p>Aucune entrée de soutien.</p>
				{/if}
			</section>
		</div>
	{/if}

	{#if tab === 'admins'}
		<section class="panel publish-form">
			<h2>Administrateurs</h2>
			<div class="admin-list">
				{#each data.admins as admin (admin.id)}
					<article class="admin-row">
						<div class="admin-row-main">
							<strong><AuthorLink name={admin.name} avatarUrl={admin.avatarUrl} size="sm" /></strong>
							<span class="admin-meta">{admin.id}</span>
						</div>
						<div class="admin-row-actions">
							<form method="POST" action="?/removeAdmin" use:enhance onsubmit={(event) => { if (!confirm('Retirer cet accès administrateur ?')) event.preventDefault(); }}>
								<input type="hidden" name="user_id" value={admin.id} />
								<button class="secondary danger" type="submit">Retirer l’accès</button>
							</form>
						</div>
					</article>
				{/each}
			</div>
			<form class="publish-form" method="POST" action="?/addAdmin" use:enhance>
				<label>Ajouter un administrateur<select name="user_id" required><option value="">Choisir un utilisateur</option>{#each promotable as user (user.id)}<option value={user.id}>{user.displayName || user.id} ({user.publications} publication{user.publications === 1 ? '' : 's'})</option>{/each}</select></label>
				<button class="button" type="submit">Ajouter comme administrateur</button>
			</form>
		</section>
	{/if}

	{#if tab === 'audit'}
		<section class="panel">
			<h2>Journal des modifications</h2>
			{#if data.audit.length}
				<div class="admin-list">
					{#each data.audit as entry (entry.id)}
						<article class="admin-row">
							<div class="admin-row-main">
								<strong>{entry.action} · {entry.tableName}</strong>
								<span>{#if entry.adminId}<AuthorLink name={entry.adminName} avatarUrl={entry.adminAvatarUrl} size="xs" />{:else}{entry.adminName}{/if} · {formatDateTime(entry.createdAt)}{#if entry.rowId} · {entry.rowId}{/if}</span>
								<details class="audit-details">
									<summary>Détails</summary>
									<pre>{JSON.stringify(entry.details, null, 2)}</pre>
								</details>
							</div>
						</article>
					{/each}
				</div>
			{:else}
				<p>Aucune modification enregistrée.</p>
			{/if}
		</section>
	{/if}
	</div>
</div>
