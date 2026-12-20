import { ADSENSE_CLIENT, ADSENSE_CMP_CERTIFIED, ADSENSE_SLOT } from '$app/env/private';
import { listActiveSupportEntries, withEnvAdsense } from '#lib/server/support.js';
import { adsenseCmpCertified, filterAdsenseForCmp } from '#lib/support.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const entries = await listActiveSupportEntries(locals.supabase);
	// Verrou CMP : aucune publicité Google AdSense (base ou variables) n’est rendue sans CMP certifiée déclarée.
	const cmpCertified = adsenseCmpCertified(ADSENSE_CMP_CERTIFIED);
	const safeEntries = { ...entries, ads: filterAdsenseForCmp(entries.ads, cmpCertified) };
	return withEnvAdsense(safeEntries, cmpCertified ? ADSENSE_CLIENT : null, cmpCertified ? ADSENSE_SLOT : null);
};
