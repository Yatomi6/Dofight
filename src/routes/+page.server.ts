import { getPublicStats, listLatestFights } from '#lib/server/catalogue.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const [fights, stats] = await Promise.all([
		listLatestFights(locals.supabase, 3),
		getPublicStats(locals.supabase)
	]);
	return { fights, stats };
};
