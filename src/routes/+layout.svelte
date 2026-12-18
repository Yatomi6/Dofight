<script lang="ts">
	import favicon from '#lib/assets/favicon.svg';
	import { page } from '$app/state';
	import type { LayoutProps } from './$types';
	import '../app.css';
	let { children, data }: LayoutProps = $props();
	const links = [
		{ href: '/', label: 'Accueil', icon: '⌂' },
		{ href: '/combats', label: 'Combats', icon: '▤' },
		{ href: '/publier', label: 'Publier', icon: '+' },
		{ href: '/statistiques', label: 'Statistiques', icon: '▥' }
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
				<a href={link.href} class:active={link.href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(link.href)}><span aria-hidden="true">{link.icon}</span>{link.label}</a>
			{/each}
		</nav>
		<div class="header-actions"><a class="header-action" href="/publier">+ Publier un combat</a><a class="header-action" href={data.user ? '/compte' : '/connexion'}>{data.user ? 'Mon compte' : 'Connexion'}</a></div>
	</div>
</header>
<main class="container">
	{@render children()}
</main>
<footer class="site-footer"><span>Dofight</span><span>Projet communautaire indépendant</span></footer>
