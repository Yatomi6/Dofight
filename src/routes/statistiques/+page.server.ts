import { TIMELINE_MONTH_OPTIONS, parseTimelineMonths } from '#lib/explore.js';
import { getPublicStatistics, listClasses } from '#lib/server/catalogue.js';
import { getPublicationTimeline } from '#lib/server/explore.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const timelineMonths = parseTimelineMonths(url.searchParams.get('graphique'));
	const [stats, classes, timeline] = await Promise.all([
		getPublicStatistics(locals.supabase),
		listClasses(locals.supabase),
		getPublicationTimeline(locals.supabase, timelineMonths)
	]);
	const classImages: Record<string, string> = {};
	for (const entry of classes) if (entry.image) classImages[entry.name] = entry.image;
	return { stats, classImages, timeline, timelineMonths, timelineOptions: TIMELINE_MONTH_OPTIONS };
};
