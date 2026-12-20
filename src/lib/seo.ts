export const DEFAULT_SITE_URL = 'https://dofight.vercel.app';
export const SITE_NAME = 'Dofight';
export const OG_IMAGE_PATH = '/og-image.png';
export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;
export const OG_IMAGE_ALT = 'Dofight, bibliothèque communautaire de combats DOFUS';

// Normalise l'URL publique du site (variable SITE_URL) avec repli sur le domaine de production.
export function normalizeSiteUrl(value: string | null | undefined): string {
	const trimmed = (value ?? '').trim();
	if (!trimmed) return DEFAULT_SITE_URL;
	try {
		const url = new URL(trimmed);
		if (url.protocol !== 'https:' && url.protocol !== 'http:') return DEFAULT_SITE_URL;
		const path = url.pathname.replace(/\/+$/, '');
		return `${url.origin}${path}`;
	} catch {
		return DEFAULT_SITE_URL;
	}
}

export function truncateDescription(value: string, maxLength = 155) {
	const text = value.replace(/\s+/g, ' ').trim();
	if (text.length <= maxLength) return text;
	return text.slice(0, maxLength - 1).replace(/\s+\S*$/, '') + '…';
}
