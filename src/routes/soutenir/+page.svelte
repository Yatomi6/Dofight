<script lang="ts">
	import GameIcon from '#lib/components/GameIcon.svelte';
	import { onMount } from 'svelte';
	import ProjectHeading from '#lib/components/ProjectHeading.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { supportHost, type SupportEntry } from '#lib/support.js';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	let adsenseFailed = $state(false);
	let failedAds = $state<Record<string, boolean>>({});
	type GoogleConsent = { callbackQueue?: { push: (callback: () => void) => unknown }; showRevocationMessage?: () => void };
	type AdsByGoogle = { push: (request: object) => unknown };
	let manageGoogle = $state<(() => void) | null>(null);
	const adsenseAd = $derived(data.ads.find((ad) => ad.adsenseClient && ad.adsenseSlot));

	onMount(() => {
		const target = window as Window & { googlefc?: GoogleConsent; adsbygoogle?: AdsByGoogle };
		target.googlefc ??= {};
		target.googlefc.callbackQueue ??= [] as Array<() => void>;
		target.googlefc.callbackQueue.push(() => {
			if (target.googlefc?.showRevocationMessage) manageGoogle = () => target.googlefc?.showRevocationMessage?.();
		});
		if (!adsenseAd?.adsenseClient) return;
		const script = document.createElement('script');
		script.async = true;
		script.crossOrigin = 'anonymous';
		script.nonce = document.querySelector<HTMLScriptElement>('script[nonce]')?.nonce ?? '';
		script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(adsenseAd.adsenseClient);
		script.dataset.dofightAdsense = 'true';
		script.onerror = () => {
			adsenseFailed = true;
		};
		script.onload = () => {
			try {
				const queue = (target.adsbygoogle ??= { push: (request: object) => (window as Window & { adsbygoogleQueue?: object[] }).adsbygoogleQueue?.push(request) });
				for (const unit of document.querySelectorAll<HTMLModElement>('ins.adsbygoogle')) {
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

{#snippet adsenseUnit(ad: SupportEntry)}
	{#if adsenseFailed}
		<p role="status">Annonce indisponible.</p>
	{:else if ad.adsenseClient && ad.adsenseSlot}
		<div class="support-ad-adsense">
			<ins class="adsbygoogle" data-ad-client={ad.adsenseClient} data-ad-slot={ad.adsenseSlot} data-ad-format="auto" data-full-width-responsive="true"></ins>
		</div>
	{/if}
{/snippet}

<Seo title="Soutenir Dofight — Dofight" description="Aide les joueurs de DOFUS en partageant un combat, un repère vidéo ou un conseil. Découvre aussi à quoi servent les dons et comment gérer les annonces." />
<div class="project-page support-wide">
	<ProjectHeading scene="support" title="Soutenir Dofight" intro="Un placement de départ, une explication ou quelques secondes de vidéo peuvent débloquer un donjon pour toute une équipe. Tu peux contribuer à Dofight gratuitement." />
	<div class="support-page">
		<div class="support-with-rails">
			{#if adsenseAd}
				<aside class="support-ad-rail support-ad-rail-left" aria-label="Publicité">
					<span class="support-ad-tag">Publicité</span>
					{@render adsenseUnit(adsenseAd)}
				</aside>
			{/if}
			<div class="support-content">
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
						<p>La cagnotte est hébergée sur la page publique Ko-fi « Dofight » (ko-fi.com/dofightsite). Vérifie le destinataire et le montant affichés sur Ko-fi avant de confirmer : Dofight ne collecte aucune coordonnée bancaire et ne perçoit aucun paiement directement.</p>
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
						<summary>Faut-il un compte Google pour participer ?</summary>
						<p>Tu peux consulter les vidéos et partager leurs liens sans compte. Pour publier un combat, ajouter un conseil ou proposer un repère, <a href="/connexion">connecte-toi avec Google</a>. Les dons passent directement par la plateforme externe.</p>
					</details>
					<details>
						<summary>Comment corriger une fiche ?</summary>
						<p>Si tu as publié le combat, retrouve-le dans <a href="/compte">Mon compte</a> pour le modifier. Sur une autre fiche, utilise le signalement pour indiquer à la modération ce qui pose problème. Précise le passage concerné si nécessaire.</p>
					</details>
					<details>
						<summary>Comment gérer les publicités ?</summary>
						<p>
							Les annonces de cette page et de ses marges sont fournies par nos partenaires publicitaires. Le consentement et la personnalisation sont gérés par la CMP certifiée de Google (Privacy &amp; Messaging) : tu peux modifier tes préférences à tout moment avec le bouton « Gérer mes préférences Google » ci-dessous. Les combats et les guides restent accessibles dans tous les cas. <a
								href="/confidentialite"
							>
								Consulter la politique de confidentialité
							</a>.
						</p>
					</details>
				</section>
				{#if data.ads.length}
					<section class="support-ads support-ads-bottom" aria-labelledby="support-ads-title">
						<div class="support-section-heading">
							<h2 id="support-ads-title">Publicités</h2>
							<p>Les annonces de cette page et de ses marges sont fournies par nos partenaires publicitaires.</p>
						</div>
						<div class="support-ad-grid">
							{#each data.ads as ad (ad.id)}
								<article class="support-ad">
									<span class="support-ad-tag">Publicité</span>
									{#if ad.adsenseClient && ad.adsenseSlot}
										{@render adsenseUnit(ad)}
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
						<div class="support-consent-actions">
							{#if manageGoogle}<button class="secondary" type="button" onclick={manageGoogle}>Gérer mes préférences Google</button>{/if}
							<a class="muted-link" href="/confidentialite">Politique de confidentialité</a>
						</div>
					</section>
				{/if}
			</div>
			{#if adsenseAd}
				<aside class="support-ad-rail support-ad-rail-right" aria-label="Publicité">
					<span class="support-ad-tag">Publicité</span>
					{@render adsenseUnit(adsenseAd)}
				</aside>
			{/if}
		</div>
	</div>
</div>
