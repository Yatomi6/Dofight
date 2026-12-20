import { classCharacterImage } from '#lib/gameImages.js';
import { getPublicStats, listClasses, listLatestFights } from '#lib/server/catalogue.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const [fights, stats, classes] = await Promise.all([listLatestFights(locals.supabase, 3), getPublicStats(locals.supabase), listClasses(locals.supabase)]);
	const characters: { name: string; image: string }[] = [];
	const seen = new Set<string>();
	const addCharacter = (key: string, name: string, headImage: string | null | undefined) => {
		if (characters.length >= 3 || !headImage || seen.has(key)) return;
		seen.add(key);
		characters.push({ name, image: classCharacterImage(headImage) ?? headImage });
	};
	for (const fight of fights) {
		for (const participant of fight.participants) addCharacter(participant.class_id ?? participant.name, participant.name, participant.image);
	}
	for (const entry of classes) addCharacter(entry.id, entry.name, entry.image);
	const boss = fights.flatMap((fight) => fight.boss_details).find((entry) => entry.image) ?? null;
	return { fights, stats, hero: { characters, boss } };
};
