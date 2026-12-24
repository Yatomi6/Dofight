<script lang="ts">
	import GameIcon from '#lib/components/GameIcon.svelte';
	import { onMount } from 'svelte';
	import ProjectHeading from '#lib/components/ProjectHeading.svelte';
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
	type GoogleConsent = { callbackQueue?: { push: (callback: () => void) => unknown }; showRevocationMessage?: () => void };
	let manageGoogle = $state<(() => void) | null>(null);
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
		// La CMP peut terminer son initialisation après le script des annonces.
		const target = window as Window & { googlefc?: GoogleConsent; adsbygoogle?: { push: (request: object) => unknown } };
		target.googlefc ??= {};
		target.googlefc.callbackQueue ??= [] as Array<() => void>;
		target.googlefc.callbackQueue.push(() => {
			if (adsConsent === 'accepted' && target.googlefc?.showRevocationMessage) manageGoogle = () => target.googlefc?.showRevocationMessage?.();
		});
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

<Seo title="Soutenir Dofight — Dofight" description="Aide les joueurs de DOFUS en partageant un combat, un repère vidéo ou un conseil. Découvre aussi à quoi servent les dons et comment gérer les annonces." />
<div class="project-page">
	<ProjectHeading scene="support" title="Soutenir Dofight" intro="Un placement de départ, une explication ou quelques secondes de vidéo peuvent débloquer un donjon pour toute une équipe. Tu peux contribuer à Dofight gratuitement." />
	<div class="support-page">
		<div class="project-columns">
			<div class="project-copy">
				<section>
					<h2><GameIcon name="tofu" size={28} />Comment aider les autres joueurs ?</h2>
					<p><strong>Tu viens de gagner un combat ?</strong> <a href="/publier">Partage la vidéo</a> avec ta composition et la version du jeu. Décris le choix qui a fait la différence. Une victoire en quinze tours peut être plus utile qu’un record si elle montre comment récupérer après une erreur.</p>
					<p><strong>Tu as repéré un tour décisif ?</strong> Ouvre la fiche dans la <a href="/combats">bibliothèque</a> et propose un repère vidéo. Un titre comme « Tour 3 — isoler le boss » indique aux prochains joueurs où regarder. L’auteur vérifie le repère avant sa publication.</p>
					<p><strong>Tu connais une variante ?</strong> Sur les <a href="/guides">pages de guides</a>, précise le rôle de chaque classe, les contraintes du succès et ce qui change si l’équipe joue dans un autre ordre. Tu peux aussi ajouter une ressource en citant sa source.</p>
				</section>
			</div>
			<aside class="project-aside">
				<h2><GameIcon name="kamas" size={28} />À quoi servent les dons ?</h2>
				<p>Les dons peuvent contribuer aux frais d’hébergement du site, au stockage des captures d’écran et au temps consacré au développement et à la maintenance.</p>
				<p>Le site reste gratuit et sans abonnement. Un don ne modifie ni les badges, ni les classements, ni la visibilité d’une publication.</p>
				<p>La cagnotte est hébergée sur la page publique Ko-fi « Dofight » (ko-fi.com/dofight). Vérifie le destinataire et le montant affichés sur Ko-fi avant de confirmer : Dofight ne collecte aucune coordonnée bancaire et ne perçoit aucun paiement directement.</p>
				<a href="/a-propos">Découvrir le projet et ses auteurs</a>
			</aside>
		</div>
		{#if data.unavailable}
			<p class="notice" role="status">Les informations de soutien sont momentanément indisponibles.</p>
		{/if}
		<section class="support-links" aria-labelledby="support-links-title">
			<div class="support-section-heading">
				<h2 id="support-links-title"><GameIcon name="gift" size={28} />Faire un don</h2>
				<p>Le paiement se fait uniquement sur le service choisi. Vérifie le destinataire, le montant et la fréquence du don avant de confirmer. Dofight ne collecte pas tes coordonnées bancaires et ne propose aucun abonnement payant.</p>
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
		<section class="support-questions" id="publicites">
			<h2><GameIcon name="book" size={28} />Questions fréquentes</h2>
			<details>
				<summary>Faut-il un compte Discord ou Google pour participer ?</summary>
				<p>Tu peux consulter les vidéos et partager leurs liens sans compte. Pour publier un combat, ajouter un conseil ou proposer un repère, <a href="/connexion">connecte-toi avec Discord ou Google</a>. Les dons passent directement par la plateforme externe.</p>
			</details>
			<details>
				<summary>Comment corriger une fiche ?</summary>
				<p>Si tu as publié le combat, retrouve-le dans <a href="/compte">Mon compte</a> pour le modifier. Sur une autre fiche, utilise le signalement pour indiquer à la modération ce qui pose problème. Précise le passage concerné si nécessaire.</p>
			</details>
			<details>
				<summary>Comment gérer les publicités ?</summary>
				<p>
					{#if data.ads.length}Les annonces sont facultatives. Tu peux les refuser ci-dessous ou choisir « Masquer les publicités » après les avoir affichées. Ce choix local reste enregistré pendant 180 jours.{:else}Aucun emplacement publicitaire n’est proposé actuellement. Si des annonces deviennent disponibles, tu pourras choisir de les afficher ici.{/if} Les combats et les guides restent accessibles
					dans tous les cas. <a href="/confidentialite">Consulter la politique de confidentialité</a>.
				</p>
			</details>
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
					<div class="support-consent-actions">
						{#if manageGoogle}<button class="secondary" type="button" onclick={manageGoogle}>Gérer mes préférences Google</button>{/if}
						<button class="link-button" type="button" onclick={() => setAdsConsent('refused')}> Masquer les publicités </button>
					</div>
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
							<strong>Afficher les publicités ?</strong> Uniquement sur cette page, des publicités de partenaires tiers{#if hasAdsense}, dont Google AdSense,{/if} peuvent être chargées. Ces partenaires peuvent utiliser des données techniques et déposer des cookies. Ce bouton ne donne pas ton accord à la personnalisation des annonces. Ton choix (version et date) est enregistré pendant 180 jours dans
							ce navigateur et tu peux le retirer à tout moment avec « Masquer les publicités ». Aucune publicité n’est chargée avant ton accord.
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
</div>
