<script lang="ts">
	import { directVideoUrl, formatDuration, videoEmbedUrl } from '#lib/catalogue.js';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	let embedUrl = $derived(videoEmbedUrl(data.fight.video_url));
	let videoFile = $derived(directVideoUrl(data.fight.video_url));
	let achievementDetails = $derived(data.fight.achievement_details ?? data.fight.achievements.map((name) => ({ name, image: null })));
</script>
<svelte:head><title>{data.fight.title} — Dofight</title></svelte:head>
<div class="page-heading"><a class="muted-link" href="/combats">← Tous les combats</a><h1>{data.fight.title}</h1><p>Niveau {data.fight.level}{data.fight.is_demo ? ' · Combat de démonstration' : ''}</p></div>
<div class="detail-grid">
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
	<aside class="panel">
		<h2>Informations</h2>
		<dl>
			<dt>Niveau</dt><dd>{data.fight.level}</dd>
			<dt>Participants</dt><dd>{data.fight.team.length}</dd>
			<dt>Nombre de tours</dt><dd>{data.fight.turns}</dd>
			<dt>Temps du combat</dt><dd>{formatDuration(data.fight.duration_seconds)}</dd>
			<dt>Vidéo</dt><dd><a class="muted-link" href={data.fight.video_url} target="_blank" rel="noreferrer">Ouvrir ↗</a></dd>
		</dl>
		{#if data.fight.boss_details.length}
			<h2>Boss</h2>
			<div class="boss-list">{#each data.fight.boss_details as boss}<span class="boss-card">{#if boss.image}<img src={boss.image} alt="" width="32" height="32" loading="lazy" />{/if}{boss.name}</span>{/each}</div>
		{:else if data.fight.bosses.length}
			<h2>Boss</h2>
			<div class="team">{#each data.fight.bosses as boss}<span>{boss}</span>{/each}</div>
		{/if}
		{#if achievementDetails.length}
			<h2>Succès</h2>
			<div class="achievement-list detail-achievements">{#each achievementDetails as achievement}<span class="achievement-chip">{#if achievement.image}<img src={achievement.image} alt="" width="26" height="26" loading="lazy" />{/if}{achievement.name}</span>{/each}</div>
		{/if}
		<h2>Composition</h2>
		<div class="participant-list">
			{#each data.fight.participants as participant}
				<div class="participant-card">
					<div class="participant-identity">
						{#if participant.image}<img class="class-icon" src={participant.image} alt="" width="30" height="30" loading="lazy" />{/if}
						<strong>{participant.name}</strong>
					</div>
					<span>Niveau {participant.level}</span>
					{#if participant.stuff}<p>{participant.stuff}</p>{:else}<span class="field-hint">Aucun stuff renseigné</span>{/if}
				</div>
			{/each}
		</div>
	</aside>
</div>
