<script lang="ts">
	import FightRow from '#lib/components/FightRow.svelte';
	import { hideOnError } from '#lib/actions.js';
	import { formatDuration } from '#lib/catalogue.js';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	let summary = $derived(data.summary);
	let initials = $derived(data.author.name.trim().split(/\s+/).slice(0, 2).map((part: string) => part[0]?.toUpperCase() ?? '').join('') || '?');
	let plural = (count: number) => count === 1 ? '' : 's';
</script>
<svelte:head>
	<title>{data.author.name} — Dofight</title>
	<meta name="description" content={'Découvre les combats publiés et les statistiques de ' + data.author.name + ' sur Dofight.'} />
</svelte:head>
<p class="detail-back"><a class="muted-link" href="/combats">← Tous les combats</a></p>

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
			</p>
		</div>
		<a class="button author-cta" href="/publier">Publier un combat</a>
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

<section class="panel author-invite">
	<div>
		<h2>Toi aussi, partage tes combats</h2>
		<p>Chaque publication enrichit ton profil, tes statistiques et aide la communauté à progresser.</p>
	</div>
	<a class="button" href="/publier">Publier mon combat</a>
</section>
