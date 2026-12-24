<script lang="ts">
	import GameIcon from '#lib/components/GameIcon.svelte';
	import { GAME_VERSION_MAX_LENGTH, GAME_VERSION_PATTERN, LATEST_GAME_VERSION } from '#lib/catalogue.js';

	type DuplicateVideo = { id: string; title: string } | null;
	type Props = {
		description: string;
		turns: number;
		hours: number;
		minutes: number;
		seconds: number;
		videoUrl: string;
		gameVersion: string;
		descriptionPreview: string;
		checkingVideo: boolean;
		duplicateVideo: DuplicateVideo;
		loggedIn: boolean;
		hasPseudo?: boolean;
		loginUrl: string;
	};

	let { description = $bindable(), turns = $bindable(), hours = $bindable(), minutes = $bindable(), seconds = $bindable(), videoUrl = $bindable(), gameVersion = $bindable(), descriptionPreview, checkingVideo, duplicateVideo, loggedIn, hasPseudo, loginUrl }: Props = $props();
</script>

<section class="panel publish-form">
	<h2><GameIcon name="sword" size={28} />Détails du combat</h2>
	{#if !loggedIn}
		<p class="notice">
			Connecte-toi pour publier ton combat. <a class="muted-link" href={loginUrl}>Se connecter</a>
		</p>
	{:else if hasPseudo === false}
		<p class="notice">
			Choisis un pseudo dans <a class="muted-link" href="/compte">Mon compte</a> avant de publier un combat.
		</p>
	{/if}
	<div class="details-grid">
		<label>
			<span class="label-text">Tours <span class="required" aria-hidden="true">*</span></span><input name="turns" type="number" min="1" max="1000" bind:value={turns} required />
		</label>
		<div class="time-field">
			<span class="label-text">Temps <span class="required" aria-hidden="true">*</span></span>
			<div class="time-inputs">
				<label>
					<input name="durationHours" type="number" min="0" max="23" bind:value={hours} aria-label="Heures" required /><span>h</span>
				</label>
				<label>
					<input name="durationMinutes" type="number" min="0" max="59" bind:value={minutes} aria-label="Minutes" required /><span>min</span>
				</label>
				<label>
					<input name="durationSeconds" type="number" min="0" max="59" bind:value={seconds} aria-label="Secondes" required /><span>s</span>
				</label>
			</div>
		</div>
		<label>
			<span class="label-text">Version du jeu <span class="required" aria-hidden="true">*</span></span><input name="gameVersion" type="text" bind:value={gameVersion} placeholder={LATEST_GAME_VERSION} pattern={GAME_VERSION_PATTERN} title={`Chiffres et points uniquement, par exemple ${LATEST_GAME_VERSION}`} maxlength={GAME_VERSION_MAX_LENGTH} autocomplete="off" spellcheck="false" required />
		</label>
		<label>
			<span class="label-text">Lien de la vidéo <span class="required" aria-hidden="true">*</span></span><input name="videoUrl" type="url" bind:value={videoUrl} placeholder="https://www.youtube.com/watch?v=..." maxlength="500" required />
		</label>
	</div>
	{#if checkingVideo}<p class="field-hint video-check" role="status">Vérification du lien vidéo…</p>{/if}
	{#if duplicateVideo}
		<p class="notice video-warning" role="status">
			Ce lien vidéo est déjà utilisé par <a class="muted-link" href={'/combats/' + duplicateVideo.id} target="_blank" rel="noreferrer">« {duplicateVideo.title} »</a>. Vérifie que ce n’est pas un doublon.
		</p>
	{/if}
	<label>
		<span class="label-text">Description <span class="required" aria-hidden="true">*</span></span><textarea name="description" rows="6" bind:value={description} placeholder="Décris ta composition et les étapes du combat." required maxlength="10000"></textarea>
	</label>
	{#if description.trim()}
		<div class="description-preview">
			<p class="field-label">Aperçu de la description</p>
			<div class="markdown-body">{@html descriptionPreview}</div>
		</div>
	{/if}
</section>
