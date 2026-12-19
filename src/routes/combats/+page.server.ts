import { listClassImages, listDungeonAchievements, listFights } from '#lib/server/catalogue.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const [fights, classImages] = await Promise.all([listFights(locals.supabase), listClassImages(locals.supabase)]);
	const dungeonTitles = new Map<string, string>();
	for (const fight of fights) {
		if (fight.kind === 'Donjon' && !dungeonTitles.has(fight.encounter_id)) {
			dungeonTitles.set(fight.encounter_id, fight.title);
		}
	}
	const achievementsByDungeon = await listDungeonAchievements(locals.supabase, [...dungeonTitles.keys()]);
	return { fights, achievementsByDungeon, classImages };
};
