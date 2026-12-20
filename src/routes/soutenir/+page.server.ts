import { ADSENSE_CLIENT, ADSENSE_SLOT } from '$app/env/private';
import { listActiveSupportEntries, withEnvAdsense } from '#lib/server/support.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const entries = await listActiveSupportEntries(locals.supabase);
	return withEnvAdsense(entries, ADSENSE_CLIENT, ADSENSE_SLOT);
};
