import { z } from 'zod';

const countNumber = z.coerce.number().int().nonnegative();

export const dungeonBadgeFightSchema = z.object({
	fight_id: z.string(),
	duration_seconds: countNumber,
	turns: countNumber,
	group_size: countNumber,
	min_level: countNumber,
	max_level: countNumber,
	team: z.array(z.string()).default([]),
	created_at: z.string(),
	author_id: z.string().nullable().default(null),
	author_name: z.string().nullable().default(null)
});
export type DungeonBadgeFight = z.infer<typeof dungeonBadgeFightSchema>;

export const dungeonClassBadgesSchema = z.object({
	class_id: z.string(),
	class_name: z.string(),
	class_image: z.string().nullable().default(null),
	fastest: dungeonBadgeFightSchema.nullable().default(null),
	lowest_level: dungeonBadgeFightSchema.nullable().default(null)
});
export type DungeonClassBadges = z.infer<typeof dungeonClassBadgesSchema>;

export const dungeonBadgesSchema = z.object({
	general: z.object({
		fastest: dungeonBadgeFightSchema.nullable().default(null),
		fastest_solo: dungeonBadgeFightSchema.nullable().default(null),
		lowest_level_solo: dungeonBadgeFightSchema.nullable().default(null)
	}).default({ fastest: null, fastest_solo: null, lowest_level_solo: null }),
	classes: z.array(dungeonClassBadgesSchema).default([])
});
export type DungeonBadges = z.infer<typeof dungeonBadgesSchema>;

export function emptyDungeonBadges(): DungeonBadges {
	return {
		general: { fastest: null, fastest_solo: null, lowest_level_solo: null },
		classes: []
	};
}

export function hasDungeonBadges(badges: DungeonBadges): boolean {
	return Boolean(
		badges.general.fastest ||
		badges.general.fastest_solo ||
		badges.general.lowest_level_solo ||
		badges.classes.length
	);
}

export function badgeGroupLabel(fight: Pick<DungeonBadgeFight, 'group_size'>): string {
	return fight.group_size === 1 ? 'Solo' : `${fight.group_size} personnages`;
}
