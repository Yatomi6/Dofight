<script lang="ts">
	import Seo from '#lib/components/Seo.svelte';
	import { hideOnError } from '#lib/actions.js';
	import { directVideoUrl, formatDuration, formatPublicationDate, videoEmbedUrl } from '#lib/catalogue.js';
	import { truncateDescription } from '#lib/seo.js';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	let embedUrl = $derived(videoEmbedUrl(data.fight.video_url));
	let videoFile = $derived(directVideoUrl(data.fight.video_url));
	let achievementDetails = $derived(data.fight.achievement_details ?? data.fight.achievements.map((name) => ({ name, image: null })));
	let description = $derived(truncateDescription(`${data.fight.title} : combat niveau ${data.fight.level}, ${data.fight.turns} tours, ${formatDuration(data.fight.duration_seconds)}. ${data.fight.description}`));

	function achievementHref(name: string) {
		return '/combats?donjon=' + encodeURIComponent(data.fight.encounter_id) + '&achievement=' + encodeURIComponent(name);
	}
</script>
<Seo title={`${data.fight.title} — Dofight`} {description} type="article" />
<p class="detail-back"><a class="muted-link" href="/combats">← Tous les combats</a></p>
<div class="detail-grid">
	<aside class="panel">
		<div class="detail-heading">
			<h1>{data.fight.title}</h1>
			<p>Niveau {data.fight.level}{data.fight.is_demo ? ' · Combat de démonstration' : ''}</p>
		</div>
		<h2>Informations</h2>
		<dl>
			<dt>Participants</dt><dd>{data.fight.team.length}</dd>
			<dt>Nombre de tours</dt><dd>{data.fight.turns}</dd>
			<dt>Temps du combat</dt><dd>{formatDuration(data.fight.duration_seconds)}</dd>
			<dt>Publication</dt><dd>{formatPublicationDate(data.fight.created_at)}</dd>
			<dt>Vidéo</dt><dd><a class="muted-link" href={data.fight.video_url} target="_blank" rel="noreferrer">Ouvrir ↗</a></dd>
		</dl>
		{#if data.fight.boss_details.length}
			<h2>Boss</h2>
			<div class="boss-list">{#each data.fight.boss_details as boss}<a class="boss-card" href={'/combats?q=' + encodeURIComponent(boss.name)} title={'Voir les combats avec ' + boss.name}>{#if boss.image}<img src={boss.image} alt="" width="32" height="32" loading="lazy" use:hideOnError />{/if}{boss.name}</a>{/each}</div>
		{:else if data.fight.bosses.length}
			<h2>Boss</h2>
			<div class="boss-list">{#each data.fight.bosses as boss}<a class="boss-card" href={'/combats?q=' + encodeURIComponent(boss)} title={'Voir les combats avec ' + boss}>{boss}</a>{/each}</div>
		{/if}
		{#if achievementDetails.length}
			<h2>Succès</h2>
			<div class="achievement-list detail-achievements">{#each achievementDetails as achievement}<a class="achievement-chip" href={achievementHref(achievement.name)} title={'Voir les combats avec le succès ' + achievement.name}>{#if achievement.image}<img src={achievement.image} alt="" width="26" height="26" loading="lazy" use:hideOnError />{/if}{achievement.name}</a>{/each}</div>
		{/if}
		<h2>Composition</h2>
		<div class="participant-list">
			{#each data.fight.participants as participant}
				<div class="participant-card">
					<div class="participant-identity">
						{#if participant.image}<img class="class-icon" src={participant.image} alt="" width="30" height="30" loading="lazy" use:hideOnError />{/if}
						<strong>{participant.name}</strong>
					</div>
					<span>Niveau {participant.level}</span>
					{#if participant.stuff}<p>{participant.stuff}</p>{:else}<span class="field-hint">Aucun stuff renseigné</span>{/if}
				</div>
			{/each}
		</div>
		<h2>Auteur</h2>
		{#if data.fight.author_id}
			<a class="author-link" href={'/auteurs/' + data.fight.author_id}>{data.fight.author_name ?? 'Auteur Dofight'}</a>
		{:else}
			<span class="author-name">Dofight{data.fight.is_demo ? ' · démo' : ''}</span>
		{/if}
	</aside>
	<article class="panel">
		<h2>Vidéo</h2>
		{#if embedUrl}
			<div class="video-frame"><iframe src={embedUrl} title="Vidéo du combat" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>
		{:else if videoFile}
			<!-- svelte-ignore a11y_media_has_caption -->
			<video class="video-frame" src={videoFile} controls preload="metadata"></video>
		{:else}
			<p><a class="muted-link" href={data.fight.video_url} target="_blank" rel="noreferrer">Ouvrir la vidéo ↗</a></p>
		{/if}
		<h2>Description</h2>
		<p>{data.fight.description}</p>
	</article>
</div>
<section class="panel report-panel">
	<details>
		<summary>Signaler ce combat</summary>
		{#if data.loggedIn}
			<form class="publish-form" method="POST" action="?/report">
				<label>Motif<select name="reason" required>
					<option value="spam">Spam ou publicité</option>
					<option value="insulte">Insulte ou harcèlement</option>
					<option value="contenu_illegal">Contenu illégal</option>
					<option value="erreur">Erreur ou information trompeuse</option>
					<option value="autre">Autre</option>
				</select></label>
				<label>Message (facultatif)<textarea name="message" rows="3" maxlength="1000" placeholder="Explique brièvement le problème."></textarea></label>
				<button class="secondary" type="submit">Envoyer le signalement</button>
			</form>
		{:else}
			<p><a class="muted-link" href="/connexion">Connecte-toi</a> pour signaler ce combat.</p>
		{/if}
		{#if form?.message}<p class="notice" role="status">{form.message}</p>{/if}
	</details>
</section>
