import { listClasses } from '#lib/server/catalogue.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	return { classes: await listClasses(locals.supabase) };
};
