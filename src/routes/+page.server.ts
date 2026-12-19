import { listClassImages, listFights } from '#lib/server/catalogue.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const [fights, classImages] = await Promise.all([listFights(locals.supabase), listClassImages(locals.supabase)]);
	return { fights, classImages };
};
