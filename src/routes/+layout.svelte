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
		{ href: '/publier', label: 'Publier', icon: '+' },
		{ href: '/statistiques', label: 'Statistiques', icon: '▥', image: statsIcon }
	];
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<header class="site-header">
	<div class="header-inner">
		<a class="brand" href="/"><img src={favicon} alt="" width="34" height="34" /> Dofight<span>.</span></a>
		<nav aria-label="Navigation principale">
			{#each links as link}
				<a href={link.href} class:active={link.href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(link.href)}><span aria-hidden="true">{#if link.image}<img class="nav-icon" src={link.image} alt="" width="22" height="22" />{:else}{link.icon}{/if}</span>{link.label}</a>
			{/each}
		</nav>
		<div class="header-actions"><a class="header-action" href={data.user ? '/compte' : '/connexion'}>{data.user ? 'Mon compte' : 'Connexion'}</a></div>
	</div>
</header>
<main class="container">
	{@render children()}
</main>
<footer class="site-footer">
	<span>Dofight</span>
	<div class="footer-links">
		<a href="/mentions-legales">Mentions légales</a>
		<a href="/confidentialite">Confidentialité</a>
		<a href="/cgu">CGU</a>
	</div>
	<span>Projet communautaire indépendant · Données Dofindex · Ankama</span>
</footer>
