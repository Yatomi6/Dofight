import { redirect } from '@sveltejs/kit';
import {
	LIBRARY_PAGE_SIZE, getDungeonDetails, listClasses, listFightsPage,
	parseLibraryFilters, parsePageParam, sanitizeLibraryFilters, type LibraryFilters
} from '#lib/server/catalogue.js';
import type { PageServerLoad } from './$types';

function canonicalLibraryParams(filters: LibraryFilters, page: number) {
	const params = new URLSearchParams();
	if (filters.q) params.set('q', filters.q);
	for (const member of filters.members) params.append('member', member);
	if (filters.donjon) params.set('donjon', filters.donjon);
	for (const achievement of filters.achievements) params.append('achievement', achievement);
	if (filters.author) params.set('auteur', filters.author);
	if (filters.members.length && filters.composition === 'exacte') params.set('composition', 'exacte');
	if (filters.turnsMin !== null) params.set('tours_min', String(filters.turnsMin));
	if (filters.turnsMax !== null) params.set('tours_max', String(filters.turnsMax));
	if (filters.durationMin !== null) params.set('duree_min', String(filters.durationMin));
	if (filters.durationMax !== null) params.set('duree_max', String(filters.durationMax));
	if (filters.levelMin !== null) params.set('niveau_min', String(filters.levelMin));
	if (filters.levelMax !== null) params.set('niveau_max', String(filters.levelMax));
	const defaultSort = filters.tri.length === 1 && filters.tri[0] === 'recent';
	if (!defaultSort) for (const value of filters.tri) params.append('tri', value);
	if (page > 1) params.set('page', String(page));
	return params;
}

export const load: PageServerLoad = async ({ locals, url }) => {
	const filters: LibraryFilters = parseLibraryFilters(url.searchParams);
	const requestedPage = parsePageParam(url.searchParams);

	let selectedDungeon: { id: string; title: string } | null = null;
	let dungeonAchievements: string[] = [];
	if (filters.donjon) {
		const details = await getDungeonDetails(locals.supabase, filters.donjon);
		if (details) {
			selectedDungeon = { id: details.encounter.id, title: details.encounter.title };
			dungeonAchievements = details.achievements.map((achievement) => achievement.name);
		} else {
			filters.donjon = '';
		}
	}
	sanitizeLibraryFilters(filters, dungeonAchievements);

	// « Charger plus » est cumulatif : ?page=N affiche les N premières pages (rechargement et historique inclus).
	const pageCount = Math.min(requestedPage, 50);
	const [classes, result] = await Promise.all([
		listClasses(locals.supabase),
		listFightsPage(locals.supabase, filters, 1, pageCount * LIBRARY_PAGE_SIZE)
	]);
	const totalPages = Math.max(1, Math.ceil(result.total / LIBRARY_PAGE_SIZE));
	const page = Math.min(requestedPage, totalPages, 50);

	// URL canonique : filtre ignoré, tri par défaut, page 1 et paramètres inconnus sont retirés.
	const canonicalSearch = canonicalLibraryParams(filters, page).toString();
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
