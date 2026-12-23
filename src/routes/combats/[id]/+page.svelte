<script lang="ts">
	import { externalDomain } from '#lib/externalLink.js';
	import GameIcon from '#lib/components/GameIcon.svelte';
	import { page } from '$app/state';
	import AuthorLink from '#lib/components/AuthorLink.svelte';
	import FightBadges from '#lib/components/FightBadges.svelte';
	import FightVersion from '#lib/components/FightVersion.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import VideoPlayer from '#lib/components/VideoPlayer.svelte';
	import { hideOnError } from '#lib/actions.js';
	import { formatDuration, formatPublicationDate } from '#lib/catalogue.js';
	import { groupApprovedTimestamps, lastTimestampTitle, TIMESTAMP_LABEL_PRESETS, TIMESTAMP_TITLE_PRESETS } from '#lib/community.js';
	import { formatTimecode, renderMarkdown } from '#lib/markdown.js';
	import { REPORT_REASONS } from '#lib/reports.js';
	import { loginHref } from '#lib/navigation.js';
	import { truncateDescription } from '#lib/seo.js';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	let seekSeconds = $state<number | undefined>(undefined);
	let loginUrl = $derived(loginHref(page.url.pathname, page.url.search));
	let baseVideoUrl = $derived(externalDomain(data.fight.video_url) ? data.fight.video_url : '');
	let reportTarget = $state('fight');
	let reportDetails: HTMLDetailsElement | undefined = $state();
	let achievementDetails = $derived(
		(data.fight.achievement_details ?? data.fight.achievements.map((name) => ({ name, image: null }))) as {
			id?: string;
			name: string;
			image: string | null;
		}[]
	);
	let description = $derived(truncateDescription(`${data.fight.title} : combat niveau ${data.fight.level}, ${data.fight.turns} tours, ${formatDuration(data.fight.duration_seconds)}. ${data.fight.description}`));
	let descriptionHtml = $derived(renderMarkdown(data.fight.description));
	let approvedTimestampGroups = $derived(groupApprovedTimestamps(data.timestamps));
	let pendingTimestamps = $derived(data.timestamps.filter((marker) => marker.status === 'pending'));
	let isFightAuthor = $derived(Boolean(data.userId && data.fight.author_id === data.userId));
	let timestampTitles = $derived([...new Set([...TIMESTAMP_TITLE_PRESETS, ...data.timestamps.map((marker) => marker.title)])]);
	let latestTimestampTitle = $derived(lastTimestampTitle(data.timestamps, data.userId));
	let defaultTimestampTitle = $derived(form && 'timestampTitle' in form ? form.timestampTitle : latestTimestampTitle);
	let timestampTitle = $derived(defaultTimestampTitle);
	let videoElement: HTMLVideoElement | undefined = $state();
	let descriptionElement: HTMLDivElement | undefined = $state();

	function achievementHref(achievement: { id?: string; name: string }) {
		if (achievement.id) return '/succes/' + encodeURIComponent(achievement.id);
		return '/combats?donjon=' + encodeURIComponent(data.fight.encounter_id) + '&achievement=' + encodeURIComponent(achievement.name);
	}

	function seekVideo(seconds: number) {
		if (!Number.isFinite(seconds)) return;
		const safe = Math.max(0, Math.floor(seconds));
		if (videoElement) {
			try {
				videoElement.currentTime = safe;
				void videoElement.play().catch(() => undefined);
			} catch {
				// Lecture directe non prête : le timecode reste affiché.
			}
		} else {
			seekSeconds = safe;
		}
		document.getElementById('video-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
	}

	function openReport(target: string) {
		reportTarget = target;
		if (reportDetails) {
			reportDetails.open = true;
			document.getElementById('signaler')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
		}
	}

	$effect(() => {
		const node = descriptionElement;
		if (!node) return;
		const handleClick = (event: MouseEvent) => {
			const target = (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-timestamp]');
			if (!target) return;
			const seconds = Number(target.dataset.timestamp);
			if (Number.isFinite(seconds)) seekVideo(seconds);
		};
		node.addEventListener('click', handleClick);
		return () => node.removeEventListener('click', handleClick);
	});
</script>

<Seo title={`${data.fight.title} — Dofight`} {description} type="article" />
<p class="detail-back"><a class="muted-link" href="/combats">← Tous les combats</a></p>
{#if form?.message}<p class="notice" role="status">{form.message}</p>{/if}
<div class="detail-grid">
	<aside class="panel">
		<div class="detail-heading">
			<h1>{data.fight.title}</h1>
			<p>
				Niveau {data.fight.level} · <FightVersion version={data.fight.game_version} /> ·
				<a class="muted-link" href={'/donjons/' + data.fight.encounter_id}>Page du donjon →</a>
			</p>
			{#if data.fight.badges.length}
				<div class="detail-badges">
					<span class="detail-badges-label">Badges de ce combat</span>
					<FightBadges badges={data.fight.badges} />
				</div>
			{/if}
		</div>
		<div class="favorite-bar">
			{#if data.loggedIn}
				<form method="POST" action="?/favorite">
					<input type="hidden" name="favorite" value={data.favorited ? 'false' : 'true'} />
					<button type="submit" class="secondary favorite-button" aria-pressed={data.favorited}>
						<GameIcon name={data.favorited ? 'pourpre' : 'ivoire'} size={23} />{data.favorited ? 'Retirer des favoris' : 'Ajouter aux favoris'}
					</button>
				</form>
			{:else}
				<a class="secondary favorite-button" href={loginUrl} title="Connecte-toi pour sauvegarder ce combat"> <GameIcon name="ivoire" size={23} />Ajouter aux favoris </a>
			{/if}
			<span class="favorite-count" aria-live="polite">
				{data.favoriteCount} favori{data.favoriteCount === 1 ? '' : 's'}
			</span>
		</div>
		<h2><GameIcon name="scroll" size={28} />Informations</h2>
		<dl>
			<dt>Participants</dt>
			<dd>{data.fight.team.length}</dd>
			<dt>Nombre de tours</dt>
			<dd>{data.fight.turns}</dd>
			<dt>Temps du combat</dt>
			<dd>{formatDuration(data.fight.duration_seconds)}</dd>
			<dt>Publication</dt>
			<dd>{formatPublicationDate(data.fight.created_at)}</dd>
			<dt>Vidéo</dt>
			<dd>
				{#if externalDomain(data.fight.video_url)}<a class="muted-link" href={data.fight.video_url} target="_blank" rel="noopener noreferrer ugc nofollow">Ouvrir · {externalDomain(data.fight.video_url)} ↗</a>{:else}Lien indisponible{/if}
			</dd>
		</dl>
		{#if data.fight.boss_details.length}
			<h2><GameIcon name="minotoror" size={28} />Boss</h2>
			<div class="boss-list">
				{#each data.fight.boss_details as boss (boss.name)}<a class="boss-card" href={'/combats?q=' + encodeURIComponent(boss.name)} title={'Voir les combats avec ' + boss.name}>
						{#if boss.image}<img src={boss.image} alt="" width="32" height="32" loading="lazy" use:hideOnError />{/if}{boss.name}
					</a>{/each}
			</div>
		{:else if data.fight.bosses.length}
			<h2><GameIcon name="minotoror" size={28} />Boss</h2>
			<div class="boss-list">
				{#each data.fight.bosses as boss (boss)}<a class="boss-card" href={'/combats?q=' + encodeURIComponent(boss)} title={'Voir les combats avec ' + boss}>
						{boss}
					</a>{/each}
			</div>
		{/if}
		{#if achievementDetails.length}
			<h2>Succès</h2>
			<div class="achievement-list detail-achievements">
				{#each achievementDetails as achievement, index (achievement.id ?? index)}<a class="achievement-chip" href={achievementHref(achievement)} title={'Voir la page du succès ' + achievement.name}>
						{#if achievement.image}<img src={achievement.image} alt="" width="26" height="26" loading="lazy" use:hideOnError />{/if}{achievement.name}
					</a>{/each}
			</div>
		{/if}
		<h2>Composition</h2>
		<div class="participant-list">
			{#each data.fight.participants as participant, index (`${participant.class_id}-${index}`)}
				<div class="participant-card">
					<div class="participant-identity">
						{#if participant.image}<img class="class-icon" src={participant.image} alt="" width="30" height="30" loading="lazy" use:hideOnError />{/if}
						<strong>
							{#if participant.class_id}<a class="muted-link" href={'/classes/' + participant.class_id}>
									{participant.name}
								</a>{:else}{participant.name}{/if}
						</strong>
					</div>
					<span>Niveau {participant.level}</span>
					{#if participant.stuff}<p>{participant.stuff}</p>{:else}<span class="field-hint"> Aucun stuff renseigné </span>{/if}
				</div>
			{/each}
		</div>
		<h2><GameIcon name="feather" size={28} />Auteur</h2>
		{#if data.fight.author_id}
			<AuthorLink name={data.fight.author_name ?? 'Auteur Dofight'} avatarUrl={data.fight.author_avatar_url} href={'/auteurs/' + data.fight.author_id} size="sm" className="author-link" />
		{:else}
			<span class="author-name">Auteur supprimé</span>
		{/if}
	</aside>
	<article class="panel">
		<div id="video-section">
			{#if baseVideoUrl}
				<VideoPlayer videoUrl={baseVideoUrl} title={data.fight.title} {loginUrl} {seekSeconds} bind:videoElement />
			{:else}
				<p class="field-hint">Aucune vidéo n’est associée à ce combat.</p>
			{/if}
		</div>
		{#if descriptionHtml}
			<div class="markdown-body" bind:this={descriptionElement}>{@html descriptionHtml}</div>
		{:else}
			<p class="field-hint">Aucune description.</p>
		{/if}
		<section class="timestamps-section" aria-labelledby="markers-title">
			<h2 id="markers-title"><GameIcon name="time" size={28} />Timecodes</h2>
			{#if approvedTimestampGroups.length}
				<div class="timestamp-groups">
					{#each approvedTimestampGroups as group, index (group.title)}
						<section class="timestamp-group" aria-labelledby={`timestamp-group-${index}`}>
							<h3 id={`timestamp-group-${index}`}>{group.title}</h3>
							<ul class="timestamp-list">
								{#each group.items as marker (marker.id)}
									<li class="timestamp-item">
										<button type="button" class="timestamp-button" onclick={() => seekVideo(marker.seconds)} title={'Aller à ' + formatTimecode(marker.seconds)}>
											<span class="timestamp-code">{formatTimecode(marker.seconds)}</span>
											<span>{marker.label}</span>
										</button>
										{#if marker.author_id && marker.author_id !== data.fight.author_id}
											<span class="timestamp-contributor">
												par <AuthorLink name={marker.author_name ?? 'un contributeur'} avatarUrl={marker.author_avatar_url} href={'/auteurs/' + marker.author_id} size="xs" />
											</span>
										{/if}
										{#if isFightAuthor}
											<form method="POST" action="?/deleteTimestamp" class="timestamp-delete">
												<input type="hidden" name="id" value={marker.id} />
												<button type="submit" class="timestamp-cross" aria-label={`Supprimer le timecode ${formatTimecode(marker.seconds)} : ${marker.label}`} title="Supprimer ce timecode">
													<span aria-hidden="true">×</span>
												</button>
											</form>
										{/if}
									</li>
								{/each}
							</ul>
						</section>
					{/each}
				</div>
			{:else}
				<p class="field-hint">Aucun timecode validé pour l’instant.</p>
			{/if}
			{#if pendingTimestamps.length}
				<div class="timestamp-pending">
					<h3>
						{data.canManageTimestamps ? `Propositions à valider (${pendingTimestamps.length})` : 'Tes propositions en attente'}
					</h3>
					<ul class="timestamp-list">
						{#each pendingTimestamps as marker (marker.id)}
							<li class="timestamp-item">
								<button type="button" class="timestamp-button" onclick={() => seekVideo(marker.seconds)} title={'Aller à ' + formatTimecode(marker.seconds)}>
									<span class="timestamp-code">{formatTimecode(marker.seconds)}</span>
									<span>{marker.title} · {marker.label}</span>
								</button>
								<span class="timestamp-contributor">
									par <AuthorLink name={marker.author_name ?? 'un contributeur'} avatarUrl={marker.author_avatar_url} href={marker.author_id ? '/auteurs/' + marker.author_id : null} size="xs" />
								</span>
								{#if data.canManageTimestamps || marker.author_id === data.userId}
									<div class="timestamp-actions">
										{#if data.canManageTimestamps}
											<form method="POST" action="?/approveTimestamp">
												<input type="hidden" name="id" value={marker.id} />
												<button type="submit" class="button timestamp-approve">Valider</button>
											</form>
										{/if}
										{#if isFightAuthor}
											<form method="POST" action="?/deleteTimestamp" class="timestamp-delete">
												<input type="hidden" name="id" value={marker.id} />
												<button type="submit" class="timestamp-cross" aria-label={`Refuser la proposition ${marker.title} : ${marker.label}`} title="Refuser cette proposition">
													<span aria-hidden="true">×</span>
												</button>
											</form>
										{:else if marker.author_id === data.userId && !data.canManageTimestamps}
											<form method="POST" action="?/deleteTimestamp">
												<input type="hidden" name="id" value={marker.id} />
												<button type="submit" class="secondary">Retirer</button>
											</form>
										{/if}
									</div>
								{/if}
							</li>
						{/each}
					</ul>
				</div>
			{/if}
			{#if data.loggedIn}
				<form class="timestamp-form" method="POST" action="?/timestamp">
					<label>
						Titre<input name="title" list="timestamp-title-presets" maxlength="60" required placeholder="Ex. : Tours de jeu" bind:value={timestampTitle} />
					</label>
					<datalist id="timestamp-title-presets">
						{#each timestampTitles as title (title)}<option value={title}></option>{/each}
					</datalist>
					<label>
						Libellé<input name="label" list="timestamp-label-presets" maxlength="80" required placeholder="Ex. : Tour 1, Phase 2" />
					</label>
					<datalist id="timestamp-label-presets">
						{#each TIMESTAMP_LABEL_PRESETS as preset (preset)}<option value={preset}></option>{/each}
					</datalist>
					<label>Timecode<input name="timecode" required placeholder="mm:ss ou hh:mm:ss" maxlength="16" /></label>
					<button class="secondary" type="submit">
						{data.canManageTimestamps ? 'Ajouter un timecode' : 'Proposer un timecode'}
					</button>
				</form>
				{#if !data.canManageTimestamps}
					<p class="field-hint">Ta proposition sera publiée après validation par l’auteur du combat.</p>
				{/if}
			{:else}
				<p class="field-hint">
					<a class="muted-link" href={loginUrl}>Connecte-toi</a> pour proposer un timecode à cette vidéo.
				</p>
			{/if}
		</section>
	</article>
</div>
{#if data.screenshots.length}
	<section class="panel screenshots-panel">
		<h2>Captures d’écran</h2>
		<div class="screenshot-grid">
			{#each data.screenshots as screenshot (screenshot.id)}
				<figure class="screenshot-card" class:end-screen={screenshot.kind === 'fin_combat'}>
					<a href={screenshot.url} target="_blank" rel="noreferrer">
						<img src={screenshot.url} alt={screenshot.kind === 'fin_combat' ? 'Écran de fin de combat — ' + data.fight.title : screenshot.caption || 'Capture d’écran du combat'} loading="lazy" use:hideOnError />
					</a>
					<figcaption>
						{#if screenshot.kind === 'fin_combat'}<span class="status-pill online">Écran de fin de combat</span>{/if}
						{#if screenshot.caption}<span>{screenshot.caption}</span>{/if}
						{#if data.loggedIn}<button type="button" class="secondary" onclick={() => openReport('screenshot:' + screenshot.id)}>Signaler cette capture</button>{/if}
						{#if data.canModerate}<form method="POST" action="?/moderateCapture"><input type="hidden" name="id" value={screenshot.id} /><label>Motif du retrait<input name="reason" minlength="3" maxlength="300" required /></label><button class="secondary" type="submit">Retirer définitivement cette capture</button></form>{/if}
					</figcaption>
				</figure>
			{/each}
		</div>
	</section>
{/if}
<section class="panel report-panel" id="signaler">
	<details bind:this={reportDetails}>
		<summary>Signaler ce combat ou un contenu</summary>
		{#if data.loggedIn}
			<form class="publish-form" method="POST" action="?/report">
				<label>
					Que veux-tu signaler ?
					<select name="target" bind:value={reportTarget}>
						<option value="fight">Ce combat</option>
						<option value="record">Le record ou la performance de ce combat</option>
						{#each data.screenshots as screenshot (screenshot.id)}
							<option value={'screenshot:' + screenshot.id}>Capture d’écran{screenshot.caption ? ' — ' + screenshot.caption : ''}</option>
						{/each}
						{#each data.timestamps as marker (marker.id)}
							<option value={'timestamp:' + marker.id}>Timecode {formatTimecode(marker.seconds)} — {marker.label}</option>
						{/each}
					</select>
				</label>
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
			<p class="field-hint">Un seul signalement par contenu et par compte. Pour un contenu qui te concerne ou une atteinte à tes droits, tu peux aussi utiliser <a class="muted-link" href="/retrait-contenu">Retrait de contenu</a>.</p>
		{:else}
			<p><a class="muted-link" href={loginUrl}>Connecte-toi</a> pour signaler ce combat, un record, une capture ou un timecode.</p>
		{/if}
	</details>
</section>
