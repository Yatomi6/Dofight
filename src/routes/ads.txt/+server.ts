import { ADSENSE_CLIENT, ADSENSE_CMP_CERTIFIED } from '$app/env/private';
import { listActiveSupportEntries } from '#lib/server/support.js';
import { adsTxtContent, adsenseCmpCertified } from '#lib/support.js';
import type { RequestHandler } from './$types';

// La vérification de l’éditeur configuré ne déclenche aucun chargement publicitaire.
// Les emplacements en base ne sont déclarés qu’après configuration de la CMP.
export const GET: RequestHandler = async ({ locals }) => {
	const cmpCertified = adsenseCmpCertified(ADSENSE_CMP_CERTIFIED);
	let entryClients: (string | null | undefined)[] = [];
	if (cmpCertified) {
		try {
			const entries = await listActiveSupportEntries(locals.supabase);
			entryClients = entries.ads.map((ad) => ad.adsenseClient);
		} catch {
			// En cas d’indisponibilité de la base, on garde au moins l’éditeur configuré par variables.
		}
	}
	const body = adsTxtContent([ADSENSE_CLIENT, ...entryClients]);
	return new Response(body, {
		headers: {
			'content-type': 'text/plain; charset=utf-8',
			'cache-control': 'public, max-age=3600'
		}
	});
};
