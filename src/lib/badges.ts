import { z } from 'zod';
import { gameVersionSchema } from './gameVersion.js';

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
	author_name: z.string().nullable().default(null),
	author_avatar_url: z.string().nullable().default(null),
	game_version: gameVersionSchema.nullable().default(null)
});
export type DungeonBadgeFight = z.infer<typeof dungeonBadgeFightSchema>;

export const dungeonClassBadgesSchema = z.object({
	class_id: z.string(),
	class_name: z.string(),
	class_image: z.string().nullable().default(null),
	fastest: dungeonBadgeFightSchema.nullable().default(null),
	lowest_level: dungeonBadgeFightSchema.nullable().default(null),
	fewest_turns: dungeonBadgeFightSchema.nullable().default(null)
});

export const dungeonBadgesSchema = z.object({
	general: z
		.object({
			fastest: dungeonBadgeFightSchema.nullable().default(null),
			fastest_solo: dungeonBadgeFightSchema.nullable().default(null),
			lowest_level_solo: dungeonBadgeFightSchema.nullable().default(null),
			fewest_turns_solo: dungeonBadgeFightSchema.nullable().default(null),
			fewest_turns_group: dungeonBadgeFightSchema.nullable().default(null)
		})
		.default({
			fastest: null,
			fastest_solo: null,
			lowest_level_solo: null,
			fewest_turns_solo: null,
			fewest_turns_group: null
		}),
	classes: z.array(dungeonClassBadgesSchema).default([])
});
export type DungeonBadges = z.infer<typeof dungeonBadgesSchema>;

export function emptyDungeonBadges(): DungeonBadges {
	return {
		general: {
			fastest: null,
			fastest_solo: null,
			lowest_level_solo: null,
			fewest_turns_solo: null,
			fewest_turns_group: null
		},
		classes: []
	};
}

export function hasDungeonBadges(badges: DungeonBadges): boolean {
	return Boolean(badges.general.fastest || badges.general.fastest_solo || badges.general.lowest_level_solo || badges.general.fewest_turns_solo || badges.general.fewest_turns_group || badges.classes.length);
}

export function badgeGroupLabel(fight: Pick<DungeonBadgeFight, 'group_size'>): string {
	return fight.group_size === 1 ? 'Solo' : `${fight.group_size} personnages`;
}

export const badgeTypeValues = ['fastest', 'fastest_solo', 'lowest_level_solo', 'fewest_turns_solo', 'fewest_turns_group', 'class_fastest', 'class_lowest_level', 'class_fewest_turns'] as const;

export const fightBadgeSchema = z.object({
	badge_type: z.enum(badgeTypeValues),
	class_name: z.string().nullable().default(null),
	encounter_id: z.string(),
	encounter_title: z.string()
});
export type FightBadge = z.infer<typeof fightBadgeSchema>;
export type BadgeKind = 'general' | 'class';

function isClassBadgeType(type: FightBadge['badge_type']): boolean {
	return type.startsWith('class_');
}

export function badgeKind(type: FightBadge['badge_type']): BadgeKind {
	return isClassBadgeType(type) ? 'class' : 'general';
}

export function sortBadgesGeneralFirst<T extends Pick<FightBadge, 'badge_type'>>(badges: readonly T[]): T[] {
	return badges
		.map((badge, index) => ({ badge, index, isClass: isClassBadgeType(badge.badge_type) }))
		.sort((left, right) => Number(left.isClass) - Number(right.isClass) || left.index - right.index)
		.map(({ badge }) => badge);
}

export const dungeonBadgeRecordSchema = dungeonBadgeFightSchema.extend({
	encounter_id: z.string(),
	encounter_title: z.string(),
	badge_type: z.enum(badgeTypeValues),
	class_id: z.string().nullable().default(null),
	class_name: z.string().nullable().default(null),
	class_image: z.string().nullable().default(null)
});
export type DungeonBadgeRecord = z.infer<typeof dungeonBadgeRecordSchema>;

export const dungeonBadgeRecordsSchema = z.array(dungeonBadgeRecordSchema);

export function badgeLabel(badge: Pick<DungeonBadgeRecord, 'badge_type' | 'class_name'>): string {
	const className = badge.class_name?.trim();
	switch (badge.badge_type) {
		case 'fastest':
			return 'Plus rapide';
		case 'fastest_solo':
			return 'Plus rapide solo';
		case 'lowest_level_solo':
			return 'Niveau le plus bas solo';
		case 'fewest_turns_solo':
			return 'Moins de tours solo';
		case 'fewest_turns_group':
			return 'Moins de tours en groupe';
		case 'class_fastest':
			return className ? `Plus rapide solo · ${className}` : 'Plus rapide solo par classe';
		case 'class_lowest_level':
			return className ? `Niveau le plus bas solo · ${className}` : 'Niveau le plus bas solo par classe';
		case 'class_fewest_turns':
			return className ? `Moins de tours solo · ${className}` : 'Moins de tours solo par classe';
	}
}

export function badgeDescription(badge: Pick<DungeonBadgeRecord, 'badge_type' | 'class_name' | 'encounter_title'> & { game_version?: string | null }): string {
	const className = badge.class_name?.trim();
	let detail: string;
	switch (badge.badge_type) {
		case 'fastest':
			detail = 'Combat le plus rapide du donjon';
			break;
		case 'fastest_solo':
			detail = 'Combat le plus rapide en solo';
			break;
		case 'lowest_level_solo':
			detail = 'Solo au niveau le plus bas du donjon';
			break;
		case 'fewest_turns_solo':
			detail = 'Combat avec le moins de tours en solo';
			break;
		case 'fewest_turns_group':
			detail = 'Combat avec le moins de tours en groupe';
			break;
		case 'class_fastest':
			detail = `Combat le plus rapide en solo avec ${className ?? 'cette classe'}`;
			break;
		case 'class_lowest_level':
			detail = `Solo au niveau le plus bas avec ${className ?? 'cette classe'}`;
			break;
		case 'class_fewest_turns':
			detail = `Combat avec le moins de tours en solo avec ${className ?? 'cette classe'}`;
			break;
	}
	return `${detail} — ${badge.encounter_title}${badge.game_version ? ` (version ${badge.game_version})` : ''}`;
}

export function badgesByFight(records: readonly DungeonBadgeRecord[]): Map<string, FightBadge[]> {
	const result = new Map<string, FightBadge[]>();
	for (const record of records) {
		const current = result.get(record.fight_id) ?? [];
		current.push({
			badge_type: record.badge_type,
			class_name: record.class_name,
			encounter_id: record.encounter_id,
			encounter_title: record.encounter_title
		});
		result.set(record.fight_id, current);
	}
	for (const [fightId, badges] of result) {
		result.set(fightId, sortBadgesGeneralFirst(badges));
	}
	return result;
}

export type BadgeDungeonGroup = {
	encounter_id: string;
	encounter_title: string;
	badges: DungeonBadgeRecord[];
};

export function groupBadgesByDungeon(records: readonly DungeonBadgeRecord[]): BadgeDungeonGroup[] {
	const groups = new Map<string, BadgeDungeonGroup>();
	for (const record of records) {
		const current = groups.get(record.encounter_id) ?? {
			encounter_id: record.encounter_id,
			encounter_title: record.encounter_title,
			badges: []
		};
		current.badges.push(record);
		groups.set(record.encounter_id, current);
	}
	return [...groups.values()].map((group) => ({ ...group, badges: sortBadgesGeneralFirst(group.badges) })).sort((left, right) => right.badges.length - left.badges.length || left.encounter_title.localeCompare(right.encounter_title, 'fr'));
}

export type BadgeHolder = {
	author_id: string | null;
	author_name: string;
	author_avatar_url: string | null;
	count: number;
	badges: DungeonBadgeRecord[];
};

export function groupBadgesByHolder(records: readonly DungeonBadgeRecord[]): BadgeHolder[] {
	const holders = new Map<string, BadgeHolder>();
	for (const record of records) {
		const key = record.author_id ?? `deleted:${record.fight_id}`;
		const current = holders.get(key) ?? {
			author_id: record.author_id,
			author_name: record.author_name?.trim() || 'Auteur supprimé',
			author_avatar_url: record.author_avatar_url ?? null,
			count: 0,
			badges: []
		};
		if (!current.author_avatar_url && record.author_avatar_url) current.author_avatar_url = record.author_avatar_url;
		current.count += 1;
		current.badges.push(record);
		holders.set(key, current);
	}
	return [...holders.values()].map((holder) => ({ ...holder, badges: sortBadgesGeneralFirst(holder.badges) })).sort((left, right) => right.count - left.count || Number(left.author_id === null) - Number(right.author_id === null) || left.author_name.localeCompare(right.author_name, 'fr'));
}
