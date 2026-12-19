import { json } from '@sveltejs/kit';
import {
	LIBRARY_PAGE_SIZE, getDungeonDetails, listFightSuggestions, listFightsPage,
	parseLibraryFilters, parsePageParam
} from '#lib/server/catalogue.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, url }) => {
	const filters = parseLibraryFilters(url.searchParams);
	const requestedPage = parsePageParam(url.searchParams);
	let selectedDungeon: { id: string; title: string } | null = null;
	let dungeonAchievements: string[] = [];
	let result;
	let suggestionsResult;

	if (filters.donjon) {
		const [details, fightsResult, suggestions] = await Promise.all([
			getDungeonDetails(locals.supabase, filters.donjon),
			listFightsPage(locals.supabase, filters, requestedPage),
			listFightSuggestions(locals.supabase, filters)
		]);
		if (details) {
			selectedDungeon = { id: details.encounter.id, title: details.encounter.title };
			dungeonAchievements = details.achievements.map((achievement) => achievement.name);
			if (filters.achievement && !dungeonAchievements.includes(filters.achievement)) {
				filters.achievement = '';
				[result, suggestionsResult] = await Promise.all([
					listFightsPage(locals.supabase, filters, requestedPage),
					listFightSuggestions(locals.supabase, filters)
				]);
			} else {
				result = fightsResult;
				suggestionsResult = suggestions;
			}
		} else {
			filters.donjon = '';
			filters.achievement = '';
			[result, suggestionsResult] = await Promise.all([
				listFightsPage(locals.supabase, filters, requestedPage),
				listFightSuggestions(locals.supabase, filters)
			]);
		}
	} else {
		filters.achievement = '';
		[result, suggestionsResult] = await Promise.all([
			listFightsPage(locals.supabase, filters, requestedPage),
			listFightSuggestions(locals.supabase, filters)
		]);
	}

	const totalPages = Math.max(1, Math.ceil(result.total / LIBRARY_PAGE_SIZE));
	const page = Math.min(result.page, totalPages);
	return json({
		fights: result.fights,
		total: result.total,
		page,
		totalPages,
		limit: LIBRARY_PAGE_SIZE,
		suggestions: suggestionsResult.suggestions,
		suggestionTotal: suggestionsResult.total,
		selectedDungeon,
		dungeonAchievements,
		filters
	}, { headers: { 'cache-control': 'public, max-age=10, s-maxage=30, stale-while-revalidate=120' } });
};
