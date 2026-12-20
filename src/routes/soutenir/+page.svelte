<script lang="ts">
	import { onMount, tick } from 'svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { supportHost } from '#lib/support.js';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	const consentKey = 'dofight-ads-consent';
	const consentVersion = 1;
	type AdsConsent = 'pending' | 'accepted' | 'refused';
	type GtagWindow = Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };
	const consentDenied = { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' } as const;
	const consentGranted = { ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted', analytics_storage: 'granted' } as const;
	let adsConsent = $state<AdsConsent>('pending');
	let failedAds = $state<Record<string, boolean>>({});
	const hasAdsense = $derived(data.ads.some((ad) => ad.adsenseClient && ad.adsenseSlot));

	// Signaux Google Consent Mode v2 : refus par défaut, mise à jour seulement après le choix du visiteur.
	function pushConsent(command: 'default' | 'update', granted: boolean) {
		if (typeof window === 'undefined') return;
		const target = window as GtagWindow;
		target.dataLayer ??= [];
		if (!target.gtag) {
			target.gtag = (...args: unknown[]) => {
				target.dataLayer?.push(args);
			};
		}
		target.gtag('consent', command, granted ? consentGranted : consentDenied);
	}

	onMount(() => {
		pushConsent('default', false);
		try {
			const raw = window.localStorage.getItem(consentKey);
			if (!raw) return;
			const stored = JSON.parse(raw) as { choice?: unknown; version?: unknown };
			if (stored.version === consentVersion && (stored.choice === 'accepted' || stored.choice === 'refused')) {
				adsConsent = stored.choice;
				pushConsent('update', stored.choice === 'accepted');
			}
		} catch {
			// Stockage indisponible ou choix ancien : le consentement est redemandé.
		}
	});

	function setAdsConsent(value: 'accepted' | 'refused') {
		adsConsent = value;
		pushConsent('update', value === 'accepted');
		try {
			window.localStorage.setItem(consentKey, JSON.stringify({ choice: value, version: consentVersion, date: new Date().toISOString() }));
		} catch {
			// Le choix reste actif pour la page courante.
		}
	}

	async function ensureAdsense() {
		const adsenseAds = data.ads.filter((ad) => ad.adsenseClient && ad.adsenseSlot);
		if (!adsenseAds.length) return;
		const client = adsenseAds[0].adsenseClient ?? '';
		if (!document.querySelector('script[data-dofight-adsense]')) {
			await new Promise<void>((resolve) => {
				const script = document.createElement('script');
				script.async = true;
				script.crossOrigin = 'anonymous';
				script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(client);
				script.dataset.dofightAdsense = 'true';
				script.addEventListener('load', () => resolve(), { once: true });
				script.addEventListener('error', () => resolve(), { once: true });
				document.head.appendChild(script);
			});
			await tick();
		}
		const adsbygoogle = (window as Window & { adsbygoogle?: unknown[] }).adsbygoogle;
		if (!Array.isArray(adsbygoogle)) return;
		for (let index = 0; index < adsenseAds.length; index += 1) {
			try {
				adsbygoogle.push({});
			} catch {
				break;
			}
		}
	}

	$effect(() => {
		if (adsConsent === 'accepted' && hasAdsense) void ensureAdsense();
	});

	function markAdFailed(id: string) {
		failedAds = { ...failedAds, [id]: true };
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
						<a class="button" href={link.url} target="_blank" rel="noopener noreferrer">
							Ouvrir le lien<span class="sr-only"> pour {link.title} (nouvel onglet)</span>
						</a>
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
							{#if ad.adsenseClient && ad.adsenseSlot}
								<div class="support-ad-adsense">
									<ins class="adsbygoogle" data-ad-client={ad.adsenseClient} data-ad-slot={ad.adsenseSlot} data-ad-format="auto" data-full-width-responsive="true"></ins>
								</div>
							{:else if ad.embedUrl}
								<iframe class="support-ad-frame" src={ad.embedUrl} title={ad.title} loading="lazy" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms" referrerpolicy="strict-origin-when-cross-origin"></iframe>
							{:else if !failedAds[ad.id]}
								<a class="support-ad-banner" href={ad.url} target="_blank" rel="noopener noreferrer sponsored">
									<img src={ad.imageUrl} alt={ad.title} loading="lazy" referrerpolicy="strict-origin-when-cross-origin" onerror={() => markAdFailed(ad.id)} />
								</a>
							{:else}
								<p class="field-hint">Cette publicité n’est pas disponible pour le moment.</p>
							{/if}
							{#if ad.description}<p class="field-hint">{ad.description}</p>{/if}
						</article>
					{/each}
				</div>
				<button class="link-button" type="button" onclick={() => setAdsConsent('refused')}> Masquer les publicités </button>
			{:else if adsConsent === 'refused'}
				<div class="panel support-consent">
					<p>Publicités masquées. Tu peux les afficher à tout moment sur cette page.</p>
					<div class="support-consent-actions">
						<button class="secondary" type="button" onclick={() => setAdsConsent('accepted')}> Afficher les publicités </button>
					</div>
				</div>
			{:else}
				<div class="panel support-consent">
					<p>
						<strong>Afficher les publicités ?</strong> Uniquement sur cette page, des publicités de partenaires tiers{#if hasAdsense}, dont Google AdSense,{/if} peuvent être chargées pour financer Dofight et mesurer leur diffusion. Google AdSense et ses partenaires peuvent déposer des cookies ou des traceurs et utiliser des données techniques, avec ton consentement transmis par le signal Consent Mode.
						Ton choix (version et date) est enregistré dans ce navigateur et tu peux le retirer à tout moment avec « Masquer les publicités ». Aucune publicité n’est chargée avant ton accord.
					</p>
					<div class="support-consent-actions">
						<button class="button" type="button" onclick={() => setAdsConsent('accepted')}> Afficher les publicités </button>
						<button class="secondary" type="button" onclick={() => setAdsConsent('refused')}>Non merci</button>
					</div>
					<p class="field-hint"><a class="muted-link" href="/confidentialite">Politique de confidentialité</a></p>
				</div>
			{/if}
		</section>
	{/if}
</div>
