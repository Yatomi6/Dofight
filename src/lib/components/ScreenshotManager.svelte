<script lang="ts">
	import GameIcon from '#lib/components/GameIcon.svelte';
	import { onDestroy, untrack } from 'svelte';
	import { hideOnError } from '#lib/actions.js';
	import { MAX_SCREENSHOTS_PER_FIGHT, type FightScreenshot, type ScreenshotKind } from '#lib/community.js';
	import { compressScreenshot, formatImageSize, screenshotTargetBytes } from '#lib/imageCompression.js';

	type ScreenshotItem = {
		key: string;
		existingId?: string;
		file?: File;
		previewUrl: string;
		caption: string;
		kind: ScreenshotKind;
		originalName: string;
		originalSize: number;
		size: number;
		optimized: boolean;
	};
	type Props = {
		initialScreenshots?: FightScreenshot[];
		processing?: boolean;
	};

	function buildScreenshotManifest(items: readonly ScreenshotItem[]) {
		let fileIndex = 0;
		return JSON.stringify(
			items.map((item) => {
				if (item.existingId) {
					return { type: 'existing', id: item.existingId, kind: item.kind, caption: item.caption.trim() };
				}
				return { type: 'new', fileIndex: fileIndex++, kind: item.kind, caption: item.caption.trim() };
			})
		);
	}

	let { initialScreenshots = [], processing = $bindable(false) }: Props = $props();
	let items = $state<ScreenshotItem[]>(
		untrack(() =>
			[...initialScreenshots]
				.sort((a, b) => a.position - b.position)
				.map((shot) => ({
					key: crypto.randomUUID(),
					existingId: shot.id,
					previewUrl: shot.url,
					caption: shot.caption,
					kind: shot.kind,
					originalName: shot.caption || 'Capture existante',
					originalSize: 0,
					size: 0,
					optimized: false
				}))
		)
	);
	let screenshotInput = $state<HTMLInputElement | undefined>();
	let screenshotMessage = $state('');
	const ownedPreviewUrls = new Set<string>();
	let screenshotManifest = $derived(buildScreenshotManifest(items));

	onDestroy(() => {
		for (const url of ownedPreviewUrls) URL.revokeObjectURL(url);
		ownedPreviewUrls.clear();
	});

	function syncScreenshotInputFiles() {
		const input = screenshotInput;
		if (!input || typeof DataTransfer === 'undefined') return;
		const transfer = new DataTransfer();
		for (const item of items) {
			if (item.file) transfer.items.add(item.file);
		}
		input.files = transfer.files;
	}

	$effect(() => {
		void screenshotInput;
		void items;
		syncScreenshotInputFiles();
	});

	async function handleScreenshotUpload(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const selectedFiles = Array.from(input.files ?? []);
		if (!selectedFiles.length) {
			syncScreenshotInputFiles();
			return;
		}
		input.value = '';
		screenshotMessage = '';
		const room = MAX_SCREENSHOTS_PER_FIGHT - items.length;
		if (room <= 0) {
			screenshotMessage = `Limite de ${MAX_SCREENSHOTS_PER_FIGHT} captures atteinte.`;
			syncScreenshotInputFiles();
			return;
		}
		const accepted = selectedFiles.slice(0, room);
		if (selectedFiles.length > room) {
			screenshotMessage = `Seules les ${room} premières captures ont été ajoutées (limite de ${MAX_SCREENSHOTS_PER_FIGHT}).`;
		}
		const queuedBytes = items.reduce((total, item) => total + (item.file?.size ?? 0), 0);
		const targetBytes = screenshotTargetBytes(accepted.length, queuedBytes);
		processing = true;
		try {
			for (const file of accepted) {
				try {
					const result = await compressScreenshot(file, { targetBytes });
					const previewUrl = URL.createObjectURL(result.file);
					ownedPreviewUrls.add(previewUrl);
					items = [
						...items,
						{
							key: crypto.randomUUID(),
							file: result.file,
							previewUrl,
							caption: '',
							kind: 'autre',
							originalName: file.name,
							originalSize: result.originalSize,
							size: result.size,
							optimized: result.optimized
						}
					];
				} catch (error) {
					screenshotMessage = error instanceof Error ? error.message : 'Impossible de préparer cette capture.';
				}
			}
		} finally {
			processing = false;
			syncScreenshotInputFiles();
		}
	}

	function updateScreenshotCaption(key: string, caption: string) {
		items = items.map((item) => (item.key === key ? { ...item, caption } : item));
	}

	function toggleScreenshotEnd(key: string) {
		items = items.map((item) => {
			if (item.key === key) return { ...item, kind: item.kind === 'fin_combat' ? 'autre' : 'fin_combat' };
			return item.kind === 'fin_combat' ? { ...item, kind: 'autre' } : item;
		});
	}

	function moveScreenshot(key: string, direction: -1 | 1) {
		const index = items.findIndex((item) => item.key === key);
		const target = index + direction;
		if (index < 0 || target < 0 || target >= items.length) return;
		const next = [...items];
		const [item] = next.splice(index, 1);
		if (item) next.splice(target, 0, item);
		items = next;
	}

	function removeScreenshotItem(key: string) {
		const item = items.find((entry) => entry.key === key);
		if (item && !item.existingId && ownedPreviewUrls.has(item.previewUrl)) {
			URL.revokeObjectURL(item.previewUrl);
			ownedPreviewUrls.delete(item.previewUrl);
		}
		items = items.filter((entry) => entry.key !== key);
	}

	function screenshotSizeLabel(item: ScreenshotItem) {
		if (item.optimized && item.size < item.originalSize) {
			return `${formatImageSize(item.size)} en WebP après optimisation (${formatImageSize(item.originalSize)} avant)`;
		}
		return `${formatImageSize(item.size)} · fichier d’origine conservé`;
	}
</script>

<section class="panel publish-form">
	<h2><GameIcon name="compass" size={28} />Captures d’écran</h2>
	<p class="field-hint screenshot-help" id="screenshot-help">
		PNG, JPEG ou WebP, {MAX_SCREENSHOTS_PER_FIGHT} captures maximum. Les images sont compressées automatiquement en WebP pour réduire leur taille en Mo, avec le moins de perte possible.
		<strong>Une capture de la fenêtre de fin de combat est très recommandée</strong> : elle montre les classes, les niveaux, le temps et le nombre de tours.
	</p>
	<label>
		<span class="label-text">
			Ajouter des captures <span class="field-hint">un seul champ, plusieurs fichiers possibles</span>
		</span>
		<input bind:this={screenshotInput} class="screenshot-upload" type="file" name="screenshots" accept="image/png,image/jpeg,image/webp" multiple onchange={handleScreenshotUpload} disabled={processing} aria-describedby="screenshot-help" />
	</label>
	{#if processing}<p class="field-hint screenshot-processing" role="status">Optimisation des captures en cours…</p>{/if}
	{#if screenshotMessage}<p class="notice screenshot-message" role="status">{screenshotMessage}</p>{/if}
	<input type="hidden" name="screenshotManifest" value={screenshotManifest} />
	{#if items.length}
		<div>
			<p class="field-label">
				Captures ({items.length}/{MAX_SCREENSHOTS_PER_FIGHT})
				<span class="field-hint">dans l’ordre d’affichage — utilise les flèches pour organiser</span>
			</p>
			<ul class="screenshot-edit-list">
				{#each items as item, index (item.key)}
					<li class="screenshot-edit-item">
						{#if item.previewUrl}<img src={item.previewUrl} alt="" width="96" height="54" loading="lazy" use:hideOnError />{/if}
						<div class="screenshot-edit-fields">
							<label>
								<span class="label-text">
									Légende de la capture {index + 1} <span class="field-hint">facultatif</span>
								</span><input class="screenshot-caption" type="text" maxlength="200" value={item.caption} oninput={(event) => updateScreenshotCaption(item.key, event.currentTarget.value)} placeholder={item.existingId ? 'Ex. : composition finale' : item.originalName} />
							</label>
							<div class="screenshot-item-meta">
								<label class="checkbox-row">
									<input class="screenshot-end" type="checkbox" checked={item.kind === 'fin_combat'} onchange={() => toggleScreenshotEnd(item.key)} /> Écran de fin de combat
								</label>
								{#if !item.existingId}<span class="screenshot-size field-hint">{screenshotSizeLabel(item)}</span>{/if}
							</div>
						</div>
						<div class="screenshot-item-actions">
							<button type="button" class="secondary screenshot-move-up" aria-label={`Monter la capture ${index + 1}`} title="Monter" disabled={index === 0} onclick={() => moveScreenshot(item.key, -1)}> ↑ </button>
							<button type="button" class="secondary screenshot-move-down" aria-label={`Descendre la capture ${index + 1}`} title="Descendre" disabled={index === items.length - 1} onclick={() => moveScreenshot(item.key, 1)}> ↓ </button>
							<button type="button" class="secondary screenshot-remove" aria-label={`Retirer la capture ${index + 1}`} title={item.existingId ? 'Supprimer cette capture' : 'Retirer'} onclick={() => removeScreenshotItem(item.key)}> × </button>
						</div>
					</li>
				{/each}
			</ul>
		</div>
	{/if}
</section>
