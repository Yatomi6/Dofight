import { classCharacterImage } from '#lib/gameImages.js';
import { listClasses, listPublicDungeons } from '#lib/server/catalogue.js';
import { listPublicAchievements } from '#lib/server/explore.js';
import { getDungeonMapUrl } from '#lib/server/gameArt.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const [dungeons, achievements, classes] = await Promise.all([listPublicDungeons(locals.supabase, '', 1, 3), listPublicAchievements(locals.supabase, '', 1, 24), listClasses(locals.supabase)]);
	const classArt = classes
		.filter((entry): entry is { id: string; name: string; image: string } => Boolean(entry.image))
		.slice(0, 6)
		.map((entry) => ({ name: entry.name, image: classCharacterImage(entry.image) ?? entry.image }));
	const achievementArt: { name: string; image: string }[] = [];
	const seenAchievementImages = new Set<string>();
	for (const achievement of achievements.achievements) {
		if (!achievement.image || seenAchievementImages.has(achievement.image)) continue;
		seenAchievementImages.add(achievement.image);
		achievementArt.push({ name: achievement.name, image: achievement.image });
		if (achievementArt.length === 3) break;
	}
	return {
		hub: {
			dungeonMap: dungeons.dungeons.map((dungeon) => getDungeonMapUrl(dungeon.id)).find((url): url is string => Boolean(url)) ?? null,
			dungeonBosses: dungeons.dungeons
				.flatMap((dungeon) => dungeon.bosses)
				.filter((boss): boss is { name: string; image: string } => Boolean(boss.image))
				.slice(0, 3),
			classes: classArt.slice(0, 3),
			achievements: achievementArt,
			palmares: classArt.slice(3, 6)
		}
	};
};
