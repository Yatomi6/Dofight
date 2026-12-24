<script lang="ts">
	import GameIcon from '#lib/components/GameIcon.svelte';
	import { enhance } from '$app/forms';
	import { tick } from 'svelte';
	import { SUPPORT_ADSENSE_CLIENT_MAX, SUPPORT_ADSENSE_SLOT_MAX, SUPPORT_DESCRIPTION_MAX, SUPPORT_EMBED_URL_MAX, SUPPORT_ENTRY_LIMIT, SUPPORT_TITLE_MAX, SUPPORT_URL_MAX, type SupportEntry } from '#lib/support.js';

	type Props = { entries: SupportEntry[]; status: { verification: boolean; slot: boolean; differentClient: boolean; cmp: boolean } };
	let { entries, status }: Props = $props();
	let supportSelectedId = $state('');
	let supportKind = $state<'link' | 'ad'>('link');
	let supportFormat = $state<'iframe' | 'banner' | 'adsense'>('banner');
	let supportFormVersion = $state(0);
	let selectedSupport = $derived(entries.find((entry) => entry.id === supportSelectedId));

	async function chooseSupport(id: string, scroll = false) {
		supportSelectedId = id;
		const entry = entries.find((item) => item.id === id);
		supportKind = entry?.kind ?? 'link';
		supportFormat = entry?.kind === 'ad' ? (entry.adsenseClient ? 'adsense' : entry.embedUrl ? 'iframe' : 'banner') : 'banner';
		if (scroll) {
			await tick();
			document.getElementById('support-form')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
			document.getElementById('support-title')?.focus({ preventScroll: true });
		}
	}
</script>

<section class="panel adsense-status" aria-labelledby="adsense-status-title">
	<h2 id="adsense-status-title">Configuration Google AdSense</h2>
	<ul>
		<li>{status.verification ? 'Balise de vérification configurée.' : 'Identifiant éditeur à renseigner dans ADSENSE_CLIENT.'} <a class="muted-link" href="/ads.txt" target="_blank" rel="noopener noreferrer">Voir ads.txt</a></li>
		<li>{status.slot ? 'Emplacement configuré.' : 'Ajouter un emplacement AdSense actif ci-dessous ou définir ADSENSE_SLOT.'}</li>
		<li>{status.cmp ? 'CMP certifiée déclarée par l’éditeur.' : 'Diffusion bloquée tant que la CMP certifiée n’est pas déclarée.'}</li>
	</ul>
	{#if status.differentClient}<p class="notice">Un emplacement actif utilise un autre identifiant que la balise de vérification. Vérifie le compte éditeur.</p>{/if}
	<p class="field-hint">Ces contrôles portent sur les réglages de Dofight. <a class="muted-link" href="https://adsense.google.com/" rel="noopener noreferrer" target="_blank">Ouvrir AdSense</a> pour créer un compte ou vérifier l’approbation du site et le message de consentement.</p>
</section>
<div class="detail-grid">
	<section class="panel publish-form">
		<h2><GameIcon name="kamas" size={26} />Page Soutenir Dofight</h2>
		<p class="field-hint">
			Ces contenus s’affichent uniquement sur <a class="muted-link" href="/soutenir" target="_blank">/soutenir</a>. Les publicités ne se chargent qu’après l’accord du visiteur. Toutes les URL doivent être en https, les iframes et images publicitaires sont limitées à des hôtes autorisés (voir les indications ci-dessous), et la page accepte jusqu’à {SUPPORT_ENTRY_LIMIT} entrées.
		</p>
		<label>
			Entrée de soutien<select value={supportSelectedId} onchange={(event) => chooseSupport((event.currentTarget as HTMLSelectElement).value)}>
				<option value="">Nouvelle entrée</option>{#each entries as entry (entry.id)}<option value={entry.id}>
						{entry.kind === 'link' ? 'Lien' : entry.adsenseClient ? 'Publicité AdSense' : entry.embedUrl ? 'Publicité iframe' : 'Publicité bannière'} — {entry.title}{entry.active ? '' : ' (masqué)'}
					</option>{/each}
			</select>
		</label>
		<form
			id="support-form"
			class="publish-form"
			method="POST"
			action="?/saveSupport"
			use:enhance={() =>
				async ({ result, update }) => {
					await update({ reset: false });
					if (result.type === 'success') supportFormVersion += 1;
				}}
		>
			{#if supportSelectedId}<input type="hidden" name="id" value={supportSelectedId} />{/if}
			<label>
				Type<select name="kind" bind:value={supportKind}>
					<option value="link">Lien de cagnotte ou de soutien</option><option value="ad">Publicité</option>
				</select>
			</label>
			{#if supportKind === 'ad'}
				<label>
					Format publicitaire<select bind:value={supportFormat}>
						<option value="banner">Bannière cliquable (URL cible + image)</option><option value="iframe"> Iframe d’un réseau publicitaire (URL d’iframe) </option><option value="adsense">Google AdSense (script)</option>
					</select>
				</label>
			{/if}
			{#key supportSelectedId + '/' + supportKind + '/' + supportFormat + '/' + supportFormVersion}
				<label>
					Titre<input id="support-title" name="title" value={selectedSupport?.title ?? ''} maxlength={SUPPORT_TITLE_MAX} required placeholder={supportKind === 'ad' ? 'Ex. : Partenaire Dofight' : 'Ex. : Cagnotte Dofight'} />
				</label>
				<label>
					Description<textarea name="description" maxlength={SUPPORT_DESCRIPTION_MAX} rows="3" placeholder="Texte court affiché sous le titre (facultatif)">{selectedSupport?.description ?? ''}</textarea>
				</label>
				{#if supportKind === 'link'}
					<label>
						URL du lien<input name="url" type="url" value={selectedSupport?.kind === 'link' ? (selectedSupport.url ?? '') : ''} maxlength={SUPPORT_URL_MAX} required placeholder="https://exemple.fr/cagnotte" />
					</label>
				{:else if supportFormat === 'iframe'}
					<label>
						URL de l’iframe publicitaire<input name="embedUrl" type="url" value={selectedSupport?.kind === 'ad' ? (selectedSupport.embedUrl ?? '') : ''} maxlength={SUPPORT_EMBED_URL_MAX} required placeholder="https://googleads.g.doubleclick.net/emplacement" />
					</label>
					<p class="field-hint">Hôtes autorisés : googleads.g.doubleclick.net, tpc.googlesyndication.com, fundingchoicesmessages.google.com, *.googlesyndication.com, *.doubleclick.net, *.google.com.</p>
				{:else if supportFormat === 'adsense'}
					<label>
						Identifiant éditeur AdSense<input name="adsenseClient" value={selectedSupport?.kind === 'ad' ? (selectedSupport.adsenseClient ?? '') : ''} maxlength={SUPPORT_ADSENSE_CLIENT_MAX} required pattern={'ca-pub-[0-9]{16}'} placeholder="ca-pub-1234567890123456" />
					</label>
					<label>
						Identifiant d’emplacement AdSense<input name="adsenseSlot" value={selectedSupport?.kind === 'ad' ? (selectedSupport.adsenseSlot ?? '') : ''} maxlength={SUPPORT_ADSENSE_SLOT_MAX} required pattern={'[0-9]{6,20}'} inputmode="numeric" placeholder="1234567890" />
					</label>
					<p class="field-hint">
						Colle l’identifiant éditeur et l’identifiant d’emplacement fournis par Google AdSense. Le script n’est chargé que sur /soutenir, après accord du visiteur, et uniquement si ADSENSE_CMP_CERTIFIED=true est défini côté serveur après configuration d’une CMP certifiée dans AdSense. Pour la balise de vérification google-adsense-account, définis aussi ADSENSE_CLIENT dans Vercel.
					</p>
				{:else}
					<label>
						URL cible de la bannière<input name="url" type="url" value={selectedSupport?.kind === 'ad' ? (selectedSupport.url ?? '') : ''} maxlength={SUPPORT_URL_MAX} required placeholder="https://partenaire.example" />
					</label>
					<label>
						URL de l’image de la bannière<input name="imageUrl" type="url" value={selectedSupport?.kind === 'ad' ? (selectedSupport.imageUrl ?? '') : ''} maxlength={SUPPORT_URL_MAX} required placeholder="https://tpc.googlesyndication.com/banniere.png" />
					</label>
					<p class="field-hint">Hôtes autorisés : api.dofindex.com, *.supabase.co, *.googleusercontent.com, *.googlesyndication.com, *.doubleclick.net, *.gstatic.com, *.google.com.</p>
				{/if}
				<label class="checkbox-row">
					<input type="checkbox" name="active" checked={selectedSupport?.active ?? true} /><span> Actif (visible sur /soutenir) </span>
				</label>
				<label>
					Ordre d’affichage<input name="sortOrder" type="number" min="-1000" max="1000" value={selectedSupport?.sortOrder ?? 0} />
				</label>
				<button class="button" type="submit">Enregistrer l’entrée</button>
			{/key}
		</form>
		{#if selectedSupport}
			<form
				method="POST"
				action="?/removeSupport"
				use:enhance={() =>
					async ({ result, update }) => {
						await update({ reset: false });
						if (result.type === 'success') {
							supportSelectedId = '';
							supportKind = 'link';
							supportFormat = 'banner';
							supportFormVersion += 1;
						}
					}}
				onsubmit={(event) => {
					if (!confirm('Supprimer cette entrée de soutien ?')) event.preventDefault();
				}}
			>
				<input type="hidden" name="id" value={selectedSupport.id} />
				<button class="secondary danger" type="submit">Supprimer cette entrée</button>
			</form>
		{/if}
	</section>
	<section class="panel">
		<h2>Entrées enregistrées</h2>
		{#if entries.length}
			<div class="admin-list">
				{#each entries as entry (entry.id)}
					<article class="admin-row">
						<div class="admin-row-main">
							<strong>
								{entry.title}
								<span class="status-pill" class:online={entry.active}>{entry.active ? 'Actif' : 'Masqué'}</span>
							</strong>
							<span>
								{entry.kind === 'link' ? 'Lien de soutien' : entry.adsenseClient ? 'Publicité Google AdSense' : entry.embedUrl ? 'Publicité (iframe)' : 'Publicité (bannière)'} · ordre {entry.sortOrder}
							</span>
							{#if entry.description}<span>{entry.description}</span>{/if}
							<span class="admin-meta">
								{entry.kind === 'link' ? entry.url : entry.adsenseClient ? `${entry.adsenseClient} · ${entry.adsenseSlot ?? ''}` : (entry.embedUrl ?? `${entry.url ?? ''} · ${entry.imageUrl ?? ''}`)}
							</span>
						</div>
						<div class="admin-row-actions">
							<button class="secondary" type="button" onclick={() => void chooseSupport(entry.id, true)}>Modifier</button>
						</div>
					</article>
				{/each}
			</div>
		{:else}
			<p>Aucune entrée de soutien.</p>
		{/if}
	</section>
</div>
