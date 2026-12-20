import { SITE_URL } from '$app/env/private';
import { normalizeSiteUrl } from '#lib/seo.js';

// Source unique de l'URL publique côté serveur (pages, sitemap, robots.txt).
export const siteUrl = normalizeSiteUrl(SITE_URL);
