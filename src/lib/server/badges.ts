import { dungeonBadgesSchema, emptyDungeonBadges, type DungeonBadges } from '../badges.js';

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
