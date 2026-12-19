import {
	badgesByFight, dungeonBadgeRecordsSchema, dungeonBadgesSchema, emptyDungeonBadges,
	type DungeonBadgeRecord, type DungeonBadges, type FightBadge
} from '../badges.js';

export async function getDungeonBadges(supabase: App.Locals['supabase'], encounterId: string): Promise<DungeonBadges> {
	if (!supabase) return emptyDungeonBadges();
	const { data, error: failure } = await supabase.rpc('get_dungeon_badges', { p_encounter_id: encounterId });
	if (failure) {
		console.warn('Badges du donjon indisponibles :', failure.message);
		return emptyDungeonBadges();
	}
	const parsed = dungeonBadgesSchema.safeParse(data ?? {});
	return parsed.success ? parsed.data : emptyDungeonBadges();
}

export async function getAllDungeonBadges(supabase: App.Locals['supabase']): Promise<DungeonBadgeRecord[]> {
	if (!supabase) return [];
	const { data, error: failure } = await supabase.rpc('get_all_dungeon_badges');
	if (failure) {
		console.warn('Badges des donjons indisponibles :', failure.message);
		return [];
	}
	const parsed = dungeonBadgeRecordsSchema.safeParse(data ?? []);
	return parsed.success ? parsed.data : [];
}

export function attachFightBadges<T extends { id: string }>(fights: T[], records: readonly DungeonBadgeRecord[]): (T & { badges: FightBadge[] })[] {
	const byFight = badgesByFight(records);
	return fights.map((fight) => ({ ...fight, badges: byFight.get(fight.id) ?? [] }));
}
