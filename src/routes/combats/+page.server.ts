import { redirect } from '@sveltejs/kit';
import {
	LIBRARY_PAGE_SIZE, getDungeonDetails, listClasses, listFightsPage,
	parseLibraryFilters, parsePageParam, type LibraryFilters
} from '#lib/server/catalogue.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const filters: LibraryFilters = parseLibraryFilters(url.searchParams);
	const requestedPage = parsePageParam(url.searchParams);

	let selectedDungeon: { id: string; title: string } | null = null;
	let dungeonAchievements: string[] = [];
	if (filters.donjon) {
		// La bibliothèque inclut les démos : le filtre donjon doit aussi les reconnaître.
		const details = await getDungeonDetails(locals.supabase, filters.donjon, true);
		if (details) {
			selectedDungeon = { id: details.encounter.id, title: details.encounter.title };
			dungeonAchievements = details.achievements.map((achievement) => achievement.name);
		} else {
			filters.donjon = '';
		}
	}
	if (filters.achievement && !dungeonAchievements.includes(filters.achievement)) filters.achievement = '';

	const [classes, result] = await Promise.all([
		listClasses(locals.supabase),
		listFightsPage(locals.supabase, filters, requestedPage)
	]);
	const totalPages = Math.max(1, Math.ceil(result.total / LIBRARY_PAGE_SIZE));
	const page = Math.min(result.page, totalPages);

	// URL canonique : filtre ignoré, tri par défaut, page 1 et paramètres inconnus sont retirés.
	const params = new URLSearchParams();
	if (filters.q) params.set('q', filters.q);
	for (const member of filters.members) params.append('member', member);
	if (filters.donjon) params.set('donjon', filters.donjon);
	if (filters.achievement) params.set('achievement', filters.achievement);
	const defaultSort = filters.tri.length === 1 && filters.tri[0] === 'recent';
	if (!defaultSort) for (const value of filters.tri) params.append('tri', value);
	if (page > 1) params.set('page', String(page));
	const canonicalSearch = params.toString();
	// Comparer les paramètres décodés : « + » et « %20 » représentent tous deux un espace.
	if (url.searchParams.toString() !== canonicalSearch) {
		redirect(307, url.pathname + (canonicalSearch ? '?' + canonicalSearch : ''));
	}

	return {
		fights: result.fights,
		total: result.total,
		page,
		totalPages,
		filters,
		classes,
		selectedDungeon,
		dungeonAchievements
	};
};
