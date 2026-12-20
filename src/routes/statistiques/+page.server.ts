import { PUBLICATION_RANGE_OPTIONS, parsePublicationRange } from '#lib/explore.js';
import { getPublicStatistics, listClasses } from '#lib/server/catalogue.js';
import { getPublicationActivity } from '#lib/server/explore.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const range = parsePublicationRange(url.searchParams.get('periode'));
	const [stats, classes, activity] = await Promise.all([
		getPublicStatistics(locals.supabase),
		listClasses(locals.supabase),
		getPublicationActivity(locals.supabase, range)
	]);
	const classImages: Record<string, string> = {};
	for (const entry of classes) if (entry.image) classImages[entry.name] = entry.image;
	return { stats, classImages, activity, range, rangeOptions: PUBLICATION_RANGE_OPTIONS };
};
