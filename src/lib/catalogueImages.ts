import { z } from 'zod';

export const CATALOGUE_IMAGE_ERROR = 'URL d’image invalide. Utilise api.dofindex.com, un stockage Supabase ou cdn.discordapp.com en HTTPS.';

export function isAllowedCatalogueImageUrl(value: string): boolean {
	const candidate = value.trim();
	if (!candidate) return true;
	let url: URL;
	try {
		url = new URL(candidate);
	} catch {
		return false;
	}
	if (url.protocol !== 'https:') return false;
	const host = url.hostname.toLowerCase();
	return host === 'api.dofindex.com' || host === 'cdn.discordapp.com' || host.endsWith('.supabase.co');
}

export const catalogueImageSchema = z.string().trim().max(500).refine(isAllowedCatalogueImageUrl, CATALOGUE_IMAGE_ERROR);
