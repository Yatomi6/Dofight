<script lang="ts">
	import { externalDomain } from '#lib/externalLink.js';
	import GameIcon from '#lib/components/GameIcon.svelte';
	import { page } from '$app/state';
	import AuthorAvatar from '#lib/components/AuthorAvatar.svelte';
	import AuthorLink from '#lib/components/AuthorLink.svelte';
	import FightRow from '#lib/components/FightRow.svelte';
	import FightVersion from '#lib/components/FightVersion.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { hideOnError } from '#lib/actions.js';
	import { badgeDescription, badgeKind, badgeLabel } from '#lib/badges.js';
	import { formatDuration } from '#lib/catalogue.js';
	import { loginHref } from '#lib/navigation.js';
	import { REPORT_REASONS } from '#lib/reports.js';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	let summary = $derived(data.summary);
	let loginUrl = $derived(loginHref(page.url.pathname, page.url.search));
	let plural = (count: number) => (count === 1 ? '' : 's');
</script>

<Seo title={`${data.author.name} — Dofight`} description={'Découvre les combats publiés et les statistiques de ' + data.author.name + ' sur Dofight.'} type="profile" />
<p class="detail-back"><a class="muted-link" href="/combats">← Tous les combats</a></p>
{#if form?.message}<p class="notice" role="status">{form.message}</p>{/if}

<section class="panel author-hero">
	<div class="author-identity">
		<AuthorAvatar name={data.author.name} avatarUrl={data.author.avatarUrl} size="lg" />
		<div class="author-copy">
			<span class="eyebrow"><GameIcon name="feather" size={23} /> Profil contributeur</span>
			<h1>{data.author.name}</h1>
			<p>
				{#if summary.publications}
					{summary.publications} combat{plural(summary.publications)} publié{plural(summary.publications)} sur {summary.dungeons}
					donjon{plural(summary.dungeons)}{#if data.author.memberSince}
						· Membre depuis {data.author.memberSince}{/if}
				{:else}
					Ce membre n’a pas encore publié de combat.{#if data.author.memberSince}
						Membre depuis {data.author.memberSince}.{/if}
				{/if}
				{data.followerCount > 0 ? ` · ${data.followerCount} abonné${data.followerCount === 1 ? '' : 's'}` : ''}
			</p>
			{#if data.author.bio}<p class="profile-bio">{data.author.bio}</p>{/if}
			{#if data.author.links.length}
				<ul class="profile-links" aria-label="Liens du profil">
					{#each data.author.links as link, index (index)}
						<li>
							{#if externalDomain(link.url)}<a href={link.url} target="_blank" rel="noopener noreferrer ugc nofollow">{link.label} · {externalDomain(link.url)} ↗</a>{:else}Lien indisponible{/if}
						</li>
					{/each}
				</ul>
			{/if}
		</div>
		<div class="author-actions">
			{#if data.loggedIn && !data.isOwnProfile}
				{#if data.following}
					<form method="POST" action="?/unfollow"><button class="secondary" type="submit">Ne plus suivre</button></form>
				{:else}
					<form method="POST" action="?/follow"><button class="button" type="submit">Suivre cet auteur</button></form>
				{/if}
			{:else if !data.loggedIn}
				<a class="secondary" href={loginUrl}>Connecte-toi pour suivre</a>
			{:else}
				<a class="secondary" href="/compte">Modifier mon profil</a>
			{/if}
			<a class="button author-cta" href="/publier">Publier un combat</a>
		</div>
	</div>
	<div class="author-stats">
		<div><strong>{summary.publications}</strong><span>Publication{plural(summary.publications)}</span></div>
		<div>
			<strong>{summary.dungeons}</strong><span>Donjon{plural(summary.dungeons)} couvert{plural(summary.dungeons)}</span>
		</div>
		<div>
			<strong>{summary.classes}</strong><span>Classe{plural(summary.classes)} jouée{plural(summary.classes)}</span>
		</div>
		<div><strong>{summary.achievements}</strong><span>Succès partagé{plural(summary.achievements)}</span></div>
	</div>
</section>

<section class="panel author-classes-panel">
	<h2><GameIcon name="shield" size={28} />Classes favorites</h2>
	{#if summary.favoriteClasses.length}
		<div class="author-classes">
			{#each summary.favoriteClasses as entry (entry.name)}
				<a class="filter-chip" href={'/combats?member=' + encodeURIComponent(entry.name)} title={'Voir les combats avec ' + entry.name}>
					{#if entry.image}<img src={entry.image} alt="" width="20" height="20" loading="lazy" use:hideOnError />{/if}{entry.name}
					<span class="class-count">{entry.count}</span>
				</a>
			{/each}
		</div>
		<p class="field-hint">
			Temps de combat partagé : {formatDuration(summary.totalDurationSeconds)}{#if summary.totalParticipants > 0}
				· {summary.totalParticipants} personnage{plural(summary.totalParticipants)} engagé{plural(summary.totalParticipants)}{/if}.
		</p>
	{:else}
		<p class="field-hint">Les classes utilisées dans ses publications apparaîtront ici.</p>
	{/if}
</section>

<section class="panel author-dungeon-badges" aria-labelledby="author-dungeon-badges-title">
	<div class="panel-heading-row">
		<div>
			<h2 id="author-dungeon-badges-title"><GameIcon name="crown" size={28} />Badges de donjon</h2>
			<p class="field-hint">
				Records actuels des donjons remportés par <AuthorLink name={data.author.name} avatarUrl={data.author.avatarUrl} size="xs" />. <a class="muted-link" href="/regles-records">Règles des records</a>.
			</p>
		</div>
		<span class="sample">{data.dungeonBadgeCount} badge{plural(data.dungeonBadgeCount)}</span>
	</div>
	{#if data.dungeonBadgeGroups.length}
		<ul class="author-badge-list">
			{#each data.dungeonBadgeGroups as group (group.encounter_id)}
				<li class="author-badge-item">
					<strong class="author-badge-dungeon">
						{#if data.dungeonImages[group.encounter_id]}<img class="badge-boss-icon" src={data.dungeonImages[group.encounter_id]} alt="" width="26" height="26" loading="lazy" use:hideOnError />{/if}{group.encounter_title}
					</strong>
					<ul class="fight-badges" aria-label={'Badges remportés sur ' + group.encounter_title}>
						{#each group.badges as badge, index (badge.fight_id + '-' + badge.badge_type + '-' + (badge.class_id ?? '') + '-' + index)}
							<li>
								<a class="fight-badge" href={'/combats/' + badge.fight_id} data-badge-kind={badgeKind(badge.badge_type)} title={badgeDescription(badge)}>
									{badgeLabel(badge)}
									<FightVersion version={badge.game_version} />
								</a>
							</li>
						{/each}
					</ul>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="field-hint">Aucun badge de donjon remporté pour le moment.</p>
	{/if}
</section>

<section class="section">
	<div class="section-heading">
		<div>
			<h2><GameIcon name="book" size={28} />Publications</h2>
			<p>
				Retrouve les combats et les stratégies partagés par <AuthorLink name={data.author.name} avatarUrl={data.author.avatarUrl} size="xs" />.
			</p>
		</div>
	</div>
	{#if data.fights.length}
		<div class="fight-list">
			{#each data.fights as fight (fight.id)}
				<FightRow {fight} />
			{/each}
		</div>
	{:else}
		<div class="empty">Aucune publication pour cet auteur.</div>
	{/if}
</section>

<section class="panel report-panel">
	<details>
		<summary>Signaler ce profil</summary>
		{#if data.loggedIn}
			<form class="publish-form" method="POST" action="?/report">
				<fieldset class="report-reasons">
					<legend>Motifs (plusieurs possibles)</legend>
					{#each REPORT_REASONS as option (option.value)}
						<label class="checkbox-row">
							<input type="checkbox" name="reasons" value={option.value} />{option.label}
						</label>
					{/each}
				</fieldset>
				<label>
					Message (facultatif)<textarea name="message" rows="3" maxlength="1000" placeholder="Explique brièvement le problème."></textarea>
				</label>
				<button class="secondary" type="submit">Envoyer le signalement</button>
			</form>
		{:else}
			<p><a class="muted-link" href={loginUrl}>Connecte-toi</a> pour signaler ce profil.</p>
		{/if}
	</details>
</section>
