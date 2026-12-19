<script lang="ts">
	import FightRow from '#lib/components/FightRow.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { hideOnError } from '#lib/actions.js';
	import { badgeDescription, badgeLabel } from '#lib/badges.js';
	import { formatDuration } from '#lib/catalogue.js';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	let summary = $derived(data.summary);
	let initials = $derived(data.author.name.trim().split(/\s+/).slice(0, 2).map((part: string) => part[0]?.toUpperCase() ?? '').join('') || '?');
	let plural = (count: number) => count === 1 ? '' : 's';
</script>
<Seo title={`${data.author.name} — Dofight`} description={'Découvre les combats publiés et les statistiques de ' + data.author.name + ' sur Dofight.'} type="profile" />
<p class="detail-back"><a class="muted-link" href="/combats">← Tous les combats</a></p>
{#if form?.message}<p class="notice" role="status">{form.message}</p>{/if}

<section class="panel author-hero">
	<div class="author-identity">
		<div class="author-avatar" aria-hidden="true">{initials}</div>
		<div class="author-copy">
			<span class="eyebrow"><span class="dot"></span> Profil contributeur</span>
			<h1>{data.author.name}</h1>
			<p>
				{#if summary.publications}
					{summary.publications} combat{plural(summary.publications)} publié{plural(summary.publications)} sur {summary.dungeons} donjon{plural(summary.dungeons)}{#if data.author.memberSince} · Membre depuis {data.author.memberSince}{/if}
				{:else}
					Ce membre n’a pas encore publié de combat.{#if data.author.memberSince} Membre depuis {data.author.memberSince}.{/if}
				{/if}
				{data.followerCount > 0 ? ` · ${data.followerCount} abonné${data.followerCount === 1 ? '' : 's'}` : ''}
			</p>
			{#if data.author.bio}<p class="profile-bio">{data.author.bio}</p>{/if}
			{#if data.author.links.length}
				<ul class="profile-links" aria-label="Liens du profil">
					{#each data.author.links as link, index (index)}
						<li><a href={link.url} target="_blank" rel="noopener noreferrer">{link.label} ↗</a></li>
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
				<a class="secondary" href="/connexion">Connecte-toi pour suivre</a>
			{:else}
				<a class="secondary" href="/compte">Modifier mon profil</a>
			{/if}
			<a class="button author-cta" href="/publier">Publier un combat</a>
		</div>
	</div>
	<div class="author-stats">
		<div><strong>{summary.publications}</strong><span>Publication{plural(summary.publications)}</span></div>
		<div><strong>{summary.dungeons}</strong><span>Donjon{plural(summary.dungeons)} couvert{plural(summary.dungeons)}</span></div>
		<div><strong>{summary.classes}</strong><span>Classe{plural(summary.classes)} jouée{plural(summary.classes)}</span></div>
		<div><strong>{summary.achievements}</strong><span>Succès partagé{plural(summary.achievements)}</span></div>
		<div><strong>{summary.avgDurationSeconds ? formatDuration(summary.avgDurationSeconds) : '—'}</strong><span>Durée moyenne</span></div>
	</div>
</section>

<div class="author-grid">
	<section class="panel">
		<h2>Classes favorites</h2>
		{#if summary.favoriteClasses.length}
			<div class="author-classes">
				{#each summary.favoriteClasses as entry (entry.name)}
					<a class="filter-chip" href={'/combats?member=' + encodeURIComponent(entry.name)} title={'Voir les combats avec ' + entry.name}>
						{#if entry.image}<img src={entry.image} alt="" width="20" height="20" loading="lazy" use:hideOnError />{/if}{entry.name}
						<span class="class-count">{entry.count}</span>
					</a>
				{/each}
			</div>
			<p class="field-hint">Temps de combat partagé : {formatDuration(summary.totalDurationSeconds)}{#if summary.totalParticipants > 0} · {summary.totalParticipants} personnage{plural(summary.totalParticipants)} engagé{plural(summary.totalParticipants)}{/if}.</p>
		{:else}
			<p class="field-hint">Les classes utilisées dans ses publications apparaîtront ici.</p>
		{/if}
	</section>
	<section class="panel">
		<h2>Trophées</h2>
		<div class="badge-grid">
			{#each summary.badges as badge (badge.id)}
				<div class="badge-card" class:earned={badge.achieved}>
					<span class="badge-icon" aria-hidden="true">{badge.achieved ? '★' : '☆'}</span>
					<div>
						<strong>{badge.label}</strong>
						<span>{badge.description}</span>
						{#if badge.achieved}
							<small>Débloqué</small>
						{:else}
							<div class="badge-progress" aria-hidden="true"><div style:width={(badge.progress / badge.target) * 100 + '%'}></div></div>
							<small>{badge.progress}/{badge.target}</small>
						{/if}
					</div>
				</div>
			{/each}
		</div>
	</section>
</div>

<section class="panel author-dungeon-badges" aria-labelledby="author-dungeon-badges-title">
	<div class="panel-heading-row">
		<div>
			<h2 id="author-dungeon-badges-title">Badges de donjon</h2>
			<p class="field-hint">Records actuels des donjons remportés par {data.author.name}.</p>
		</div>
		<span class="sample">{data.dungeonBadgeCount} badge{plural(data.dungeonBadgeCount)}</span>
	</div>
	{#if data.dungeonBadgeGroups.length}
		<ul class="author-badge-list">
			{#each data.dungeonBadgeGroups as group (group.encounter_id)}
				<li class="author-badge-item">
					<strong>{group.encounter_title}</strong>
					<ul class="fight-badges" aria-label={'Badges remportés sur ' + group.encounter_title}>
						{#each group.badges as badge, index (badge.fight_id + '-' + badge.badge_type + '-' + (badge.class_id ?? '') + '-' + index)}
							<li>
								<a class="fight-badge" href={'/combats/' + badge.fight_id} title={badgeDescription(badge)}>
									<span class="fight-badge-medal" aria-hidden="true">★</span>{badgeLabel(badge)}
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
		<div><h2>Publications</h2><p>Retrouve les combats et les stratégies partagés par {data.author.name}.</p></div>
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
