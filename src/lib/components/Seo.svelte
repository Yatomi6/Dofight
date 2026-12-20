<script lang="ts">
	import { page } from '$app/state';
	import { DEFAULT_SITE_URL, OG_IMAGE_ALT, OG_IMAGE_HEIGHT, OG_IMAGE_PATH, OG_IMAGE_WIDTH, SITE_NAME } from '#lib/seo.js';
	let {
		title,
		description,
		image = OG_IMAGE_PATH,
		imageAlt = OG_IMAGE_ALT,
		type = 'website',
		noindex = false
	}: {
		title: string;
		description: string;
		image?: string;
		imageAlt?: string;
		type?: string;
		noindex?: boolean;
	} = $props();
	let siteUrl = $derived((page.data as { siteUrl?: string }).siteUrl ?? DEFAULT_SITE_URL);
	let canonical = $derived(siteUrl + (page.url.pathname === '/' ? '/' : page.url.pathname));
	let imageUrl = $derived(image.startsWith('http') ? image : siteUrl + image);
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	<meta name="robots" content={noindex ? 'noindex, nofollow' : 'index, follow'} />
	{#if !noindex}<link rel="canonical" href={canonical} />{/if}
	<meta property="og:site_name" content={SITE_NAME} />
	<meta property="og:locale" content="fr_FR" />
	<meta property="og:type" content={type} />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={canonical} />
	<meta property="og:image" content={imageUrl} />
	<meta property="og:image:type" content="image/png" />
	<meta property="og:image:width" content={String(OG_IMAGE_WIDTH)} />
	<meta property="og:image:height" content={String(OG_IMAGE_HEIGHT)} />
	<meta property="og:image:alt" content={imageAlt} />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={title} />
	<meta name="twitter:description" content={description} />
	<meta name="twitter:image" content={imageUrl} />
	<meta name="twitter:image:alt" content={imageAlt} />
</svelte:head>
