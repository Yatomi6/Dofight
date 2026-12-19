<script lang="ts">
	import { onMount } from 'svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { supportHost } from '#lib/support.js';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	const consentKey = 'dofight-ads-consent';
	let adsConsent = $state<'pending' | 'accepted' | 'refused'>('pending');

	onMount(() => {
		try {
			const stored = window.localStorage.getItem(consentKey);
			if (stored === 'accepted' || stored === 'refused') adsConsent = stored;
		} catch {
			// Stockage indisponible : le consentement est redemandé à chaque visite.
		}
	});

	function setAdsConsent(value: 'accepted' | 'refused') {
		adsConsent = value;
		try {
			window.localStorage.setItem(consentKey, value);
		} catch {
			// Le choix reste actif pour la page courante.
		}
	}
</script>
<Seo title="Soutenir Dofight — Dofight" description="Soutiens Dofight : liens de cagnottes et de soutien, et publicités qui financent le site." />
<div class="section-heading support-heading">
	<div>
		<h1 class="page-heading">Soutenir Dofight</h1>
		<p>Dofight est un projet communautaire indépendant et gratuit. Ton soutien aide à financer l’hébergement, le nom de domaine et le temps de développement.</p>
	</div>
</div>
<div class="support-page">
	<section class="panel support-intro" aria-labelledby="support-intro-title">
		<h2 id="support-intro-title">Pourquoi soutenir Dofight ?</h2>
		<p>Le site vit grâce à la communauté et reste sans abonnement ni compte payant. Tu peux aider de deux façons : utiliser un lien de cagnotte ou de soutien ci-dessous, ou simplement laisser les publicités s’afficher sur cette page.</p>
	</section>
	{#if data.unavailable}
		<p class="notice" role="status">Les informations de soutien sont momentanément indisponibles.</p>
	{/if}
	<section class="support-links" aria-labelledby="support-links-title">
		<div class="support-section-heading">
			<h2 id="support-links-title">Faire un don ou un coup de pouce</h2>
			<p>Ces liens ouvrent des services externes. Leurs conditions et leurs propres politiques de confidentialité s’appliquent.</p>
		</div>
		{#if data.links.length}
			<ul class="support-link-list">
				{#each data.links as link (link.id)}
					<li class="support-link-card">
						<h3>{link.title}</h3>
						{#if link.description}<p>{link.description}</p>{/if}
						{#if supportHost(link.url)}<span class="support-link-host">{supportHost(link.url)}</span>{/if}
						<a class="button" href={link.url} target="_blank" rel="noopener noreferrer">Ouvrir le lien<span class="sr-only"> pour {link.title} (nouvel onglet)</span></a>
					</li>
				{/each}
			</ul>
		{:else}
			<div class="panel"><p>Les liens de soutien seront ajoutés ici prochainement.</p></div>
		{/if}
	</section>
	{#if data.ads.length}
		<section class="support-ads" aria-labelledby="support-ads-title">
			<div class="support-section-heading">
				<h2 id="support-ads-title">Publicités</h2>
				<p>Les publicités ci-dessous financent Dofight. Elles ne s’affichent que sur cette page et uniquement après ton accord.</p>
			</div>
			{#if adsConsent === 'accepted'}
				<div class="support-ad-grid">
					{#each data.ads as ad (ad.id)}
						<article class="support-ad">
							<span class="support-ad-tag">Publicité</span>
							{#if ad.embedUrl}
								<iframe class="support-ad-frame" src={ad.embedUrl} title={ad.title} loading="lazy"
									sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms"
									referrerpolicy="strict-origin-when-cross-origin"></iframe>
							{:else}
								<a class="support-ad-banner" href={ad.url} target="_blank" rel="noopener noreferrer sponsored">
									<img src={ad.imageUrl} alt={ad.title} loading="lazy" referrerpolicy="strict-origin-when-cross-origin" />
								</a>
							{/if}
							{#if ad.description}<p class="field-hint">{ad.description}</p>{/if}
						</article>
					{/each}
				</div>
				<button class="link-button" type="button" onclick={() => setAdsConsent('refused')}>Masquer les publicités</button>
			{:else if adsConsent === 'refused'}
				<div class="panel support-consent">
					<p>Publicités masquées. Tu peux les afficher à tout moment sur cette page.</p>
					<div class="support-consent-actions">
						<button class="secondary" type="button" onclick={() => setAdsConsent('accepted')}>Afficher les publicités</button>
					</div>
				</div>
			{:else}
				<div class="panel support-consent">
					<p><strong>Afficher les publicités ?</strong> Elles sont chargées depuis des services tiers, uniquement sur cette page et seulement si tu cliques ci-dessous. Ton choix est enregistré dans ce navigateur. Aucune publicité n’est chargée avant ton accord.</p>
					<div class="support-consent-actions">
						<button class="button" type="button" onclick={() => setAdsConsent('accepted')}>Afficher les publicités</button>
						<button class="secondary" type="button" onclick={() => setAdsConsent('refused')}>Non merci</button>
					</div>
					<p class="field-hint"><a class="muted-link" href="/confidentialite">Politique de confidentialité</a></p>
				</div>
			{/if}
		</section>
	{/if}
</div>
