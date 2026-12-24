import { json } from '@sveltejs/kit';
import { enforceRateLimit } from '#lib/server/rateLimit.js';
import { getDungeonDetails, listFightSuggestions, parseLibraryFilters, sanitizeLibraryFilters } from '#lib/server/catalogue.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (event) => {
	const limited = await enforceRateLimit(event, 'search');
	if (limited) return limited;
	const { locals, url } = event;
	const filters = parseLibraryFilters(url.searchParams);
	let dungeonAchievements: string[] = [];
	if (filters.donjon) {
		const details = await getDungeonDetails(locals.supabase, filters.donjon);
		if (details) dungeonAchievements = details.achievements.map((achievement) => achievement.name);
		else filters.donjon = '';
	}
	sanitizeLibraryFilters(filters, dungeonAchievements);
	const result = await listFightSuggestions(locals.supabase, filters);
	return json(result, { headers: { 'cache-control': 'public, max-age=10, s-maxage=30, stale-while-revalidate=120' } });
};
