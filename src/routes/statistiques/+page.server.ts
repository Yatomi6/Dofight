import { getPublicStatistics, listClasses } from '#lib/server/catalogue.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const [stats, classes] = await Promise.all([
		getPublicStatistics(locals.supabase),
		listClasses(locals.supabase)
	]);
	const classImages: Record<string, string> = {};
	for (const entry of classes) if (entry.image) classImages[entry.name] = entry.image;
	return { stats, classImages };
};
