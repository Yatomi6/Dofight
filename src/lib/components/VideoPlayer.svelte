<script lang="ts">
	import GameIcon from '#lib/components/GameIcon.svelte';
	import { directVideoUrl, videoEmbedUrl, videoSource } from '#lib/catalogue.js';
	import { externalDomain } from '#lib/externalLink.js';

	type Props = {
		videoUrl: string;
		title: string;
		loginUrl: string;
		seekSeconds?: number;
		videoElement?: HTMLVideoElement;
	};
	let { videoUrl, title, loginUrl, seekSeconds = undefined, videoElement = $bindable<HTMLVideoElement | undefined>(undefined) }: Props = $props();

	const source = $derived(videoSource(videoUrl));
	const embedUrl = $derived(videoEmbedUrl(videoUrl, seekSeconds));
	const directUrl = $derived(directVideoUrl(videoUrl));
	const providerLabel = $derived(source?.provider === 'youtube' ? 'YouTube' : source?.provider === 'dailymotion' ? 'Dailymotion' : 'le service vidéo');
	const external = $derived(externalDomain(videoUrl));
	let loaded = $state(false);
	let checking = $state(false);
	let availability = $state<'idle' | 'available' | 'unavailable' | 'unknown'>('idle');

	function loadPlayer() {
		loaded = true;
	}

	async function checkAvailability() {
		if (checking) return;
		checking = true;
		availability = 'idle';
		try {
			const response = await fetch(`/api/combats/video-status?url=${encodeURIComponent(videoUrl)}`, { headers: { accept: 'application/json' } });
			const payload = (await response.json().catch(() => null)) as { available?: boolean | null } | null;
			if (!response.ok || !payload) availability = 'unknown';
			else if (payload.available === true) availability = 'available';
			else if (payload.available === false) availability = 'unavailable';
			else availability = 'unknown';
		} catch {
			availability = 'unknown';
		} finally {
			checking = false;
		}
	}

	$effect(() => {
		const element = videoElement;
		if (!element || !loaded) return;
		if (typeof seekSeconds === 'number' && Number.isFinite(seekSeconds)) {
			try {
				element.currentTime = Math.max(0, Math.floor(seekSeconds));
				void element.play().catch(() => undefined);
			} catch {
				// Le navigateur appliquera le timecode dès que la vidéo sera prête.
			}
		}
	});
</script>

<div class="video-player">
	{#if loaded && embedUrl}
		<div class="video-frame">
			<iframe src={embedUrl} title={`Vidéo du combat — ${title}`} loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>
		</div>
		<div class="video-player-footer">
			<span class="field-hint">Lecteur {providerLabel} chargé après ton clic.</span>
			<button class="secondary" type="button" onclick={() => (loaded = false)}>Masquer le lecteur</button>
		</div>
	{:else if loaded && directUrl}
		<!-- svelte-ignore a11y_media_has_caption -->
		<video class="video-frame" bind:this={videoElement} src={directUrl} controls preload="metadata"></video>
		<div class="video-player-footer">
			<span class="field-hint">Vidéo chargée après ton clic.</span>
			<button class="secondary" type="button" onclick={() => (loaded = false)}>Masquer le lecteur</button>
		</div>
	{:else if embedUrl || directUrl}
		<div class="video-facade">
			<div class="video-facade-icon" aria-hidden="true"><GameIcon name="time" size={44} /></div>
			<div class="video-facade-copy">
				<strong>{title}</strong>
				<p class="field-hint">
					{#if embedUrl}
						Le lecteur {providerLabel} n’est chargé qu’après ton clic. Avant ton choix, aucune requête n’est envoyée à {providerLabel}.
					{:else}
						La vidéo n’est chargée qu’après ton clic. Avant ton choix, aucune requête n’est envoyée au serveur de la vidéo.
					{/if}
				</p>
				{#if typeof seekSeconds === 'number' && seekSeconds > 0}
					<p class="field-hint">La lecture démarrera à {Math.floor(seekSeconds / 60)}:{String(Math.floor(seekSeconds % 60)).padStart(2, '0')} après ton clic.</p>
				{/if}
			</div>
			<div class="video-facade-actions">
				<button class="button" type="button" onclick={loadPlayer}>Lire la vidéo</button>
				{#if embedUrl}
					<button class="secondary" type="button" onclick={checkAvailability} disabled={checking}>
						{checking ? 'Vérification…' : 'Vérifier la disponibilité'}
					</button>
				{/if}
				{#if external}
					<a class="muted-link" href={videoUrl} target="_blank" rel="noopener noreferrer ugc nofollow">Ouvrir sur {external} ↗</a>
				{/if}
			</div>
			{#if availability !== 'idle'}
				<p class="notice" role="status">
					{#if availability === 'available'}
						Vidéo disponible sur {providerLabel}.
					{:else if availability === 'unavailable'}
						La vidéo semble supprimée, privée ou inaccessible sur {providerLabel}. <a class="muted-link" href="#signaler">Signaler ce contenu</a> — ou <a class="muted-link" href={loginUrl}>connecte-toi pour le signaler</a>.
					{:else}
						Impossible de vérifier la disponibilité pour le moment. Tu peux toujours essayer de lire la vidéo ou la signaler après connexion.
					{/if}
				</p>
			{/if}
			<p class="field-hint">Vidéo supprimée ou privée ? <a class="muted-link" href="#signaler">Signaler ce contenu</a>.</p>
		</div>
	{:else if external}
		<p>
			<a class="muted-link" href={videoUrl} target="_blank" rel="noopener noreferrer ugc nofollow">Ouvrir la vidéo · {external} ↗</a>
		</p>
	{:else}
		<p>Lien vidéo indisponible.</p>
	{/if}
</div>
