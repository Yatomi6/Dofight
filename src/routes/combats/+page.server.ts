import { filterSchema, type FightSort } from '#lib/catalogue.js';
import {
	LIBRARY_PAGE_SIZE, getDungeonDetails, listClasses, listFightsPage,
	type LibraryFilters
} from '#lib/server/catalogue.js';
import type { PageServerLoad } from './$types';

const shape = filterSchema.shape;
const pick = <T>(schema: { safeParse: (value: unknown) => { success: true; data: T } | { success: false } }, value: string | null, fallback: T): T => {
	const parsed = schema.safeParse(value ?? undefined);
	return parsed.success ? parsed.data : fallback;
};

export const load: PageServerLoad = async ({ locals, url }) => {
	const rawPage = Number(url.searchParams.get('page') ?? '1');
	const requestedPage = Number.isInteger(rawPage) && rawPage >= 1 ? Math.min(rawPage, 10000) : 1;
	const tri: FightSort = url.searchParams.get('tri') === 'ancien' ? 'ancien' : 'recent';
	const filters: LibraryFilters = {
		q: pick(shape.q, url.searchParams.get('q'), ''),
		member: pick(shape.member, url.searchParams.get('member'), ''),
		donjon: pick(shape.donjon, url.searchParams.get('donjon'), ''),
		achievement: pick(shape.achievement, url.searchParams.get('achievement'), ''),
		tri
	};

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
	if (filters.achievement && !dungeonAchievements.includes(filters.achievement)) filters.achievement = '';

	const [classes, result] = await Promise.all([
		listClasses(locals.supabase),
		listFightsPage(locals.supabase, filters, requestedPage)
	]);
	const totalPages = Math.max(1, Math.ceil(result.total / LIBRARY_PAGE_SIZE));
	return {
		fights: result.fights,
		total: result.total,
		page: Math.min(result.page, totalPages),
		totalPages,
		pageSize: LIBRARY_PAGE_SIZE,
		filters,
		classes,
		selectedDungeon,
		dungeonAchievements
	};
};
