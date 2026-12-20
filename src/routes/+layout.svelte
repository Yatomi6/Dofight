<script lang="ts">
	import combatIcon from '#lib/assets/combat-icon.svg';
	import favicon from '#lib/assets/favicon.svg';
	import statsIcon from '#lib/assets/stats-icon.svg';
	import { page } from '$app/state';
	import type { LayoutProps } from './$types';
	import '../app.css';
	let { children, data }: LayoutProps = $props();
	const links = [
		{ href: '/combats', label: 'Combats', icon: '▤', image: combatIcon },
		{ href: '/guides', label: 'Guides', icon: '✦' },
		{ href: '/publier', label: 'Publier', icon: '+' },
		{ href: '/palmares', label: 'Palmarès', icon: '★' },
		{ href: '/statistiques', label: 'Statistiques', icon: '▥', image: statsIcon }
	];
	function isActive(href: string) {
		const path = page.url.pathname;
		if (href === '/guides') return ['/guides', '/donjons', '/classes', '/succes'].some((prefix) => path === prefix || path.startsWith(prefix + '/'));
		if (href === '/palmares') return path === '/palmares' || path.startsWith('/palmares/');
		return path === href || path.startsWith(href + '/');
	}
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<meta name="theme-color" content="#275b48" />
</svelte:head>

<a class="skip-link" href="#contenu">Aller au contenu principal</a>
<header class="site-header">
	<div class="header-inner">
		<a class="brand" href="/"><img src={favicon} alt="" width="34" height="34" /> Dofight<span>.</span></a>
		<nav aria-label="Navigation principale">
			{#each links as link}
				{@const active = isActive(link.href)}
				<a href={link.href} class:active aria-current={active ? 'page' : undefined}><span aria-hidden="true">{#if link.image}<img class="nav-icon" src={link.image} alt="" width="22" height="22" />{:else}{link.icon}{/if}</span>{link.label}</a>
			{/each}
		</nav>
		<div class="header-actions"><a class="header-action" href={data.user ? '/compte' : '/connexion'}>{data.user ? 'Mon compte' : 'Connexion'}{#if data.user && data.unreadNotifications > 0}<span class="notification-badge" aria-label={`${data.unreadNotifications} notification${data.unreadNotifications === 1 ? '' : 's'} non lue${data.unreadNotifications === 1 ? '' : 's'}`}>{data.unreadNotifications}</span>{/if}</a></div>
	</div>
</header>
<main id="contenu" class="container" tabindex="-1">
	{@render children()}
</main>
<footer class="site-footer">
	<span>Dofight</span>
	<div class="footer-links">
		<a href="/soutenir">Soutenir Dofight</a>
		<a href="/mentions-legales">Mentions légales</a>
		<a href="/confidentialite">Confidentialité</a>
		<a href="/cgu">CGU</a>
	</div>
	<span>Projet communautaire indépendant · Données Dofindex · Ankama</span>
</footer>
