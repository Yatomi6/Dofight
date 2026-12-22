<script lang="ts">
	import { externalDomain } from '#lib/externalLink.js';
	import GameIcon from '#lib/components/GameIcon.svelte';
	import AuthorLink from './AuthorLink.svelte';
	import { formatDateTime } from '#lib/catalogue.js';
	import { GUIDE_BODY_MAX, GUIDE_TITLE_MAX, GUIDE_URL_MAX, type GuideEntry, type GuideTargetType } from '#lib/guides.js';
	import { renderMarkdown } from '#lib/markdown.js';
	import { loginHref } from '#lib/navigation.js';
	import { REPORT_REASONS } from '#lib/reports.js';
	import { page } from '$app/state';

	let {
		entries = [],
		targetType,
		loggedIn = false,
		userId = null,
		admin = false
	}: {
		entries: GuideEntry[];
		targetType: GuideTargetType;
		loggedIn?: boolean;
		userId?: string | null;
		admin?: boolean;
	} = $props();

	let tips = $derived(entries.filter((entry) => entry.kind === 'tip'));
	let resources = $derived(entries.filter((entry) => entry.kind === 'resource'));
	let targetLabel = $derived(targetType === 'dungeon' ? 'ce donjon' : targetType === 'class' ? 'cette classe' : 'ce succès');
	let loginUrl = $derived(loginHref(page.url.pathname, page.url.search));
</script>

<section class="section guide-section" aria-labelledby="guide-tips-title">
	<div class="section-heading">
		<div>
			<h2 id="guide-tips-title"><GameIcon name="feather" size={28} />Conseils des joueurs</h2>
			<p>Astuces et retours d’expérience partagés par la communauté pour {targetLabel}.</p>
		</div>
		<span class="sample">{tips.length} conseil{tips.length === 1 ? '' : 's'}</span>
	</div>
	{#if tips.length}
		<ul class="guide-entry-list">
			{#each tips as entry (entry.id)}
				<li class="guide-entry panel">
					<div class="guide-entry-head">
						<strong>{entry.title}</strong>
						<span class="guide-entry-meta">
							<AuthorLink name={entry.author_name} avatarUrl={entry.author_avatar_url} href={entry.author_id ? '/auteurs/' + entry.author_id : null} size="xs" /> · {formatDateTime(entry.created_at)}
						</span>
					</div>
					<div class="markdown-body">{@html renderMarkdown(entry.body)}</div>
					<div class="guide-entry-actions">
						{#if userId && (entry.author_id === userId || admin)}
							<form method="POST" action="?/removeGuide" class="guide-delete">
								<input type="hidden" name="id" value={entry.id} />
								<button class="secondary" type="submit" aria-label={`Supprimer ${entry.title}`}>Supprimer</button>
							</form>
						{/if}
						{#if loggedIn}
							<details class="guide-report">
								<summary>Signaler</summary>
								<form method="POST" action="?/reportGuide">
									<input type="hidden" name="entryId" value={entry.id} />
									<fieldset class="report-reasons">
										<legend>Motifs (plusieurs possibles)</legend>
										{#each REPORT_REASONS as option (option.value)}
											<label class="checkbox-row"><input type="checkbox" name="reasons" value={option.value} />{option.label}</label>
										{/each}
									</fieldset>
									<label>Message (facultatif)<textarea name="message" rows="2" maxlength="1000"></textarea></label>
									<button class="secondary" type="submit">Envoyer le signalement</button>
								</form>
							</details>
						{/if}
					</div>
				</li>
			{/each}
		</ul>
	{:else}
		<div class="empty">Aucun conseil partagé pour {targetLabel} pour le moment.</div>
	{/if}
	{#if loggedIn}
		<form class="publish-form panel guide-form" method="POST" action="?/addGuide">
			<input type="hidden" name="kind" value="tip" />
			<h3>Proposer un conseil</h3>
			<label>
				Titre du conseil<input name="title" required maxlength={GUIDE_TITLE_MAX} placeholder="Ex. : gérer le boss au tour 4" />
			</label>
			<label>
				Conseil<textarea name="body" rows="4" required minlength="10" maxlength={GUIDE_BODY_MAX} placeholder="Explique ta stratégie, ton stuff ou un piège à éviter."></textarea>
			</label>
			<button class="button" type="submit">Publier le conseil</button>
		</form>
	{:else}
		<p class="field-hint">
			<a class="muted-link" href={loginUrl}>Connecte-toi</a> pour proposer un conseil ou une ressource.
		</p>
	{/if}
</section>

<section class="panel guide-resources" aria-labelledby="guide-resources-title">
	<div class="panel-heading-row">
		<h2 id="guide-resources-title"><GameIcon name="book" size={28} />Ressources externes</h2>
		<span class="sample">{resources.length} ressource{resources.length === 1 ? '' : 's'}</span>
	</div>
	<p class="field-hint">Guides, vidéos et outils utiles proposés par la communauté. Les liens s’ouvrent dans un nouvel onglet.</p>
	{#if resources.length}
		<ul class="guide-entry-list">
			{#each resources as entry (entry.id)}
				<li class="guide-entry resource-entry">
					<div class="guide-entry-head">
						{#if entry.url}
							<h3>
								{#if externalDomain(entry.url)}<a class="muted-link" href={entry.url} target="_blank" rel="noopener noreferrer ugc nofollow">{entry.title} · {externalDomain(entry.url)} ↗</a>{:else}Lien indisponible{/if}
							</h3>
						{:else}
							<strong>{entry.title}</strong>
						{/if}
						<span class="guide-entry-meta">
							<AuthorLink name={entry.author_name} avatarUrl={entry.author_avatar_url} href={entry.author_id ? '/auteurs/' + entry.author_id : null} size="xs" /> · {formatDateTime(entry.created_at)}
						</span>
					</div>
					{#if entry.body}<div class="markdown-body">{@html renderMarkdown(entry.body)}</div>{/if}
					<div class="guide-entry-actions">
						{#if userId && (entry.author_id === userId || admin)}
							<form method="POST" action="?/removeGuide" class="guide-delete">
								<input type="hidden" name="id" value={entry.id} />
								<button class="secondary" type="submit" aria-label={`Supprimer ${entry.title}`}>Supprimer</button>
							</form>
						{/if}
						{#if loggedIn}
							<details class="guide-report">
								<summary>Signaler</summary>
								<form method="POST" action="?/reportGuide">
									<input type="hidden" name="entryId" value={entry.id} />
									<fieldset class="report-reasons">
										<legend>Motifs (plusieurs possibles)</legend>
										{#each REPORT_REASONS as option (option.value)}
											<label class="checkbox-row"><input type="checkbox" name="reasons" value={option.value} />{option.label}</label>
										{/each}
									</fieldset>
									<label>Message (facultatif)<textarea name="message" rows="2" maxlength="1000"></textarea></label>
									<button class="secondary" type="submit">Envoyer le signalement</button>
								</form>
							</details>
						{/if}
					</div>
				</li>
			{/each}
		</ul>
	{:else}
		<div class="empty">Aucune ressource partagée pour {targetLabel} pour le moment.</div>
	{/if}
	{#if loggedIn}
		<form class="publish-form panel guide-form guide-resource-form" method="POST" action="?/addGuide">
			<input type="hidden" name="kind" value="resource" />
			<h3>Partager une ressource</h3>
			<label>
				Titre de la ressource<input name="title" required maxlength={GUIDE_TITLE_MAX} placeholder="Ex. : guide vidéo du donjon" />
			</label>
			<label>URL<input name="url" type="url" required maxlength={GUIDE_URL_MAX} placeholder="https://…" /></label>
			<label>
				Description (facultatif)<textarea name="body" rows="3" maxlength={GUIDE_BODY_MAX} placeholder="Explique en quelques mots ce que contient la ressource."></textarea>
			</label>
			<button class="button" type="submit">Partager la ressource</button>
		</form>
	{/if}
</section>
