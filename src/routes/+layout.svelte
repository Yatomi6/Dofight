<script lang="ts">
	import GameIcon from '#lib/components/GameIcon.svelte';
	import favicon from '#lib/assets/favicon.svg';
	import { page } from '$app/state';
	import { loginHref } from '#lib/navigation.js';
	import type { LayoutProps } from './$types';
	import '../app.css';
	let { children, data }: LayoutProps = $props();
	const supportPage = $derived(page.url.pathname === '/soutenir');
	const links = [
		{ href: '/combats', label: 'Combats', icon: 'sword' },
		{ href: '/guides', label: 'Guides', icon: 'book' },
		{ href: '/publier', label: 'Publier', icon: 'feather' },
		{ href: '/palmares', label: 'Palmarès', icon: 'crown' },
		{ href: '/statistiques', label: 'Statistiques', icon: 'statistics' },
		{ href: '/soutenir', label: 'Soutenir', icon: 'kamas' }
	] as const;
	const navLinks = $derived(data.admin ? [...links, { href: '/administration', label: 'Administration', icon: 'key' as const }] : links);

	function toggleTheme() {
		const root = document.documentElement;
		const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
		root.dataset.theme = theme;
		try {
			localStorage.setItem('dofight-theme', theme);
		} catch (error) {}
		const meta = document.getElementById('theme-color-meta');
		if (meta) meta.setAttribute('content', getComputedStyle(root).getPropertyValue('--bg').trim());
	}

	function isActive(href: string) {
		const path = page.url.pathname;
		if (href === '/guides') return ['/guides', '/donjons', '/classes', '/succes'].some((prefix) => path === prefix || path.startsWith(prefix + '/'));
		if (href === '/palmares') return path === '/palmares' || path.startsWith('/palmares/');
		return path === href || path.startsWith(href + '/');
	}
	import { syncDraftOwner } from '#lib/publicationDraft.js';
	$effect(() => {
		try {
			syncDraftOwner(localStorage, data.user?.id ?? '');
		} catch {
			/* Stockage désactivé. */
		}
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	{#if data.adsenseClient}<meta name="google-adsense-account" content={data.adsenseClient} />{/if}
</svelte:head>

<a class="skip-link" href="#contenu">Aller au contenu principal</a>
<header data-sveltekit-reload={supportPage || undefined} class="site-header">
	<div class="header-inner">
		<a class="brand" href="/"><img src={favicon} alt="" width="34" height="34" /> Dofight<span>.</span></a>
		<nav aria-label="Navigation principale">
			{#each navLinks as link (link.href)}
				{@const active = isActive(link.href)}
				<a data-sveltekit-reload={link.href === '/soutenir' || supportPage || undefined} href={link.href} class:active aria-current={active ? 'page' : undefined}>
					<span aria-hidden="true">
						<GameIcon name={link.icon} size={28} />
					</span>{link.label}
				</a>
			{/each}
		</nav>
		<div class="header-actions">
			<button type="button" class="theme-toggle" onclick={toggleTheme} aria-label="Changer de thème" title="Changer de thème">
				<svg class="theme-icon theme-icon-sun" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
					<circle cx="12" cy="12" r="4.2" /><path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6" />
				</svg>
				<svg class="theme-icon theme-icon-moon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
					<path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5 8.5 8.5 0 1 0 20.5 14.2Z" />
				</svg>
			</button>
			<a class="header-action" href={data.user ? '/compte' : loginHref(page.url.pathname, page.url.search)}>
				{#if data.user}Mon compte{:else}<GameIcon name="tofu" size={24} />Connexion{/if}{#if data.user && data.unreadNotifications > 0}<span class="notification-badge" aria-label={`${data.unreadNotifications} notification${data.unreadNotifications === 1 ? '' : 's'} non lue${data.unreadNotifications === 1 ? '' : 's'}`}>
						{data.unreadNotifications}
					</span>{/if}
			</a>
		</div>
	</div>
</header>
{#if data.siteNotices.length}
	<div class="site-banner" role="status">
		{#each data.siteNotices as notice (notice)}<p>{notice}</p>{/each}
	</div>
{/if}
{#if data.user && data.termsOutdated && page.url.pathname !== '/cgu'}
	<div class="site-banner" role="status">
		<p>Les conditions générales d’utilisation ont été mises à jour. <a class="muted-link" href="/cgu">Les lire et les accepter</a>.</p>
	</div>
{/if}
<main data-sveltekit-reload={supportPage || undefined} id="contenu" class="container" tabindex="-1">
	{@render children()}
</main>
<footer data-sveltekit-reload={supportPage || undefined} class="site-footer">
	<span>Dofight</span>
	<div class="footer-links">
		<a href="/a-propos">À propos</a>
		<a data-sveltekit-reload href="/soutenir">Soutenir Dofight</a>
		<a href="/mentions-legales">Mentions légales</a>
		<a href="/confidentialite">Confidentialité</a>
		<a href="/cgu">CGU</a>
		<a href="/regles-records">Règles des records</a>
		<a href="/retrait-contenu">Retrait de contenu</a>
	</div>
	<span>Projet communautaire indépendant · Données Dofindex · Ankama</span>
</footer>
