import { listDungeonOptions } from '#lib/server/catalogue.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const dungeons = await listDungeonOptions(locals.supabase);
	dungeons.sort((left, right) => left.level - right.level || left.title.localeCompare(right.title, 'fr'));
	return { dungeons };
};
