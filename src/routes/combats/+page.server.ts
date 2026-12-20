import { fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { LIBRARY_PAGE_SIZE, achievementImagesByName, canonicalLibraryParams, getDungeonDetails, listClasses, listFightsPage, listLibraryGameVersions, parseLibraryFilters, parsePageParam, sanitizeLibraryFilters, type LibraryFilters } from '#lib/server/catalogue.js';
import { createSavedFilter, deleteSavedFilter, listSavedFilters } from '#lib/server/savedFilters.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const filters: LibraryFilters = parseLibraryFilters(url.searchParams);
	const requestedPage = parsePageParam(url.searchParams);
	const user = await locals.getUser();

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

	// « Charger plus » est cumulatif : ?page=N affiche les N premières pages (rechargement et historique inclus).
	const pageCount = Math.min(requestedPage, 50);
	const [classes, initialResult, saved, gameVersions] = await Promise.all([listClasses(locals.supabase), listFightsPage(locals.supabase, filters, 1, pageCount * LIBRARY_PAGE_SIZE), user && locals.supabase ? listSavedFilters(locals.supabase, user.id) : Promise.resolve({ filters: [], unavailable: false }), listLibraryGameVersions(locals.supabase)]);
	let result = initialResult;
	if (filters.version && !gameVersions.includes(filters.version)) {
		filters.version = '';
		result = await listFightsPage(locals.supabase, filters, 1, pageCount * LIBRARY_PAGE_SIZE);
	}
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
		gameVersions,
		selectedDungeon,
		dungeonAchievements,
		dungeonAchievementImages,
		loggedIn: Boolean(user),
		savedFilters: saved.filters,
		savedFiltersUnavailable: saved.unavailable
	};
};

export const actions: Actions = {
	default: async ({ locals, request }) => {
		const user = await locals.getUser();
		if (!user || !locals.supabase) return fail(401, { message: 'Connecte-toi pour gérer tes filtres enregistrés.' });
		const values = Object.fromEntries(await request.formData());
		const intent = typeof values.intent === 'string' ? values.intent : '';
		if (intent === 'delete') {
			const parsed = z.object({ id: z.uuid() }).safeParse(values);
			if (!parsed.success) return fail(400, { message: 'Filtre invalide.' });
			const result = await deleteSavedFilter(locals.supabase, user.id, parsed.data.id);
			if (!result.ok) return fail(result.status, { message: result.message });
			return { message: result.message };
		}
		if (intent !== 'save') return fail(400, { message: 'Demande invalide.' });
		const name = typeof values.name === 'string' ? values.name : '';
		const query = typeof values.query === 'string' ? values.query : '';
		const result = await createSavedFilter(locals.supabase, user.id, name, query);
		if (!result.ok) return fail(result.status, { message: result.message, name });
		return { message: result.message };
	}
};
