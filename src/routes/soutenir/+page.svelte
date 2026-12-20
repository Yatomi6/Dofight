<script lang="ts">
	import { onMount } from 'svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { supportHost } from '#lib/support.js';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	const consentKey = 'dofight-ads-consent';
	const consentVersion = 2;
	type AdsConsent = 'pending' | 'accepted' | 'refused';
	type GtagWindow = Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };
	const consentDenied = { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' } as const;
	const consentLifetime = 180 * 86400000;
	let adsenseFailed = $state(false);
	let adsConsent = $state<AdsConsent>('pending');
	let failedAds = $state<Record<string, boolean>>({});
	const hasAdsense = $derived(data.ads.some((ad) => ad.adsenseClient && ad.adsenseSlot));

	// Signaux Google Consent Mode v2 : refus par défaut, seule la CMP peut accorder des finalités.
	function pushConsent(command: 'default' | 'update') {
		if (typeof window === 'undefined') return;
		const target = window as GtagWindow;
		target.dataLayer ??= [];
		if (!target.gtag) {
			target.gtag = (...args: unknown[]) => {
				target.dataLayer?.push(args);
			};
		}
		target.gtag('consent', command, consentDenied);
	}

	onMount(() => {
		pushConsent('default');
		try {
			const raw = window.localStorage.getItem(consentKey);
			if (!raw) return;
			const stored = JSON.parse(raw) as { choice?: unknown; version?: unknown; date?: string };
			const age = Date.now() - Date.parse(stored.date ?? '');
			if (age >= 0 && age < consentLifetime && stored.version === consentVersion && (stored.choice === 'accepted' || stored.choice === 'refused')) {
				adsConsent = stored.choice;
				if (stored.choice === 'refused') pushConsent('update');
			}
		} catch {
			// Stockage indisponible ou choix ancien : le consentement est redemandé.
		}
	});

	function setAdsConsent(value: 'accepted' | 'refused') {
		adsConsent = value;
		if (value === 'refused') pushConsent('update');
		try {
			window.localStorage.setItem(consentKey, JSON.stringify({ choice: value, version: consentVersion, date: new Date().toISOString() }));
		} catch {
			// Le choix reste actif pour la page courante.
		}
		// Un script tiers déjà exécuté ne peut être déchargé qu'en quittant le document.
		if (value === 'refused' && document.querySelector('script[data-dofight-adsense]')) window.location.reload();
	}

	$effect(() => {
		if (adsConsent !== 'accepted' || !hasAdsense) return;
		const units = document.querySelectorAll<HTMLModElement>('ins.adsbygoogle');
		const client = units[0]?.dataset.adClient;
		if (!client) return;
		const script = document.createElement('script');
		script.async = true;
		script.crossOrigin = 'anonymous';
		script.nonce = document.querySelector<HTMLScriptElement>('script[nonce]')?.nonce ?? '';
		script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(client);
		script.dataset.dofightAdsense = 'true';
		script.onerror = () => {
			adsenseFailed = true;
		};
		script.onload = () => {
			if (adsConsent !== 'accepted') return;
			const target = window as Window & { adsbygoogle?: { push: (request: object) => unknown } };
			try {
				const queue = (target.adsbygoogle ??= [] as object[]);
				for (const unit of units) {
					if (unit.isConnected && !unit.hasAttribute('data-adsbygoogle-status')) queue.push({});
				}
			} catch {
				adsenseFailed = true;
			}
		};
		document.head.appendChild(script);
		return () => {
			script.onload = script.onerror = null;
			script.remove();
		};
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
		<p>Le site vit grâce à la communauté et reste sans abonnement ni compte payant. Les dons sont facultatifs. Ils ne donnent aucun avantage dans le classement des combats.</p>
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
				<p>Les annonces ne s’affichent que sur cette page et uniquement après ton accord.</p>
			</div>
			{#if adsConsent === 'accepted'}
				<div class="support-ad-grid">
					{#each data.ads as ad (ad.id)}
						<article class="support-ad">
							<span class="support-ad-tag">Publicité</span>
							{#if ad.adsenseClient && ad.adsenseSlot}
								{#if adsenseFailed}<p role="status">Annonce indisponible.</p>{:else}<div class="support-ad-adsense">
										<ins class="adsbygoogle" data-ad-client={ad.adsenseClient} data-ad-slot={ad.adsenseSlot} data-ad-format="auto" data-full-width-responsive="true"></ins>
									</div>
								{/if}{:else if ad.embedUrl}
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
						<strong>Afficher les publicités ?</strong> Uniquement sur cette page, des publicités de partenaires tiers{#if hasAdsense}, dont Google AdSense,{/if} peuvent être chargées. Ces partenaires peuvent utiliser des données techniques et déposer des cookies. Ce bouton ne donne pas ton accord à la personnalisation des annonces. Ton choix (version et date) est enregistré pendant 180 jours dans ce
						navigateur et tu peux le retirer à tout moment avec « Masquer les publicités ». Aucune publicité n’est chargée avant ton accord.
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
