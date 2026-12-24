import { json } from '@sveltejs/kit';
import { enforceRateLimit } from '#lib/server/rateLimit.js';
import { LIBRARY_PAGE_SIZE, achievementImagesByName, getDungeonDetails, listFightSuggestions, listFightsPage, parseLibraryFilters, parsePageParam, sanitizeLibraryFilters } from '#lib/server/catalogue.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (event) => {
	const limited = await enforceRateLimit(event, 'search');
	if (limited) return limited;
	const { locals, url } = event;
	const filters = parseLibraryFilters(url.searchParams);
	const requestedPage = parsePageParam(url.searchParams);
	let selectedDungeon: { id: string; title: string } | null = null;
	let dungeonAchievements: string[] = [];
	let dungeonAchievementImages: Record<string, string> = {};

	if (filters.donjon) {
		const details = await getDungeonDetails(locals.supabase, filters.donjon);
		if (details) {
			selectedDungeon = { id: details.encounter.id, title: details.encounter.title };
			dungeonAchievements = details.achievements.map((achievement) => achievement.name);
			dungeonAchievementImages = achievementImagesByName(details.achievements);
		} else {
			filters.donjon = '';
		}
	}
	sanitizeLibraryFilters(filters, dungeonAchievements);
	const [result, suggestionsResult] = await Promise.all([listFightsPage(locals.supabase, filters, requestedPage), listFightSuggestions(locals.supabase, filters)]);

	const totalPages = Math.max(1, Math.ceil(result.total / LIBRARY_PAGE_SIZE));
	const page = Math.min(result.page, totalPages);
	return json(
		{
			fights: result.fights,
			total: result.total,
			page,
			totalPages,
			limit: LIBRARY_PAGE_SIZE,
			suggestions: suggestionsResult.suggestions,
			suggestionTotal: suggestionsResult.total,
			selectedDungeon,
			dungeonAchievements,
			dungeonAchievementImages,
			filters
		},
		{ headers: { 'cache-control': 'public, max-age=10, s-maxage=30, stale-while-revalidate=120' } }
	);
};
