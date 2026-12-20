import { error } from '@sveltejs/kit';
import { badgesByFight, dungeonBadgeRecordsSchema, dungeonBadgesSchema, emptyDungeonBadges, type DungeonBadgeRecord, type DungeonBadges, type FightBadge } from '../badges.js';

type Supabase = NonNullable<App.Locals['supabase']>;

// La RPC get_all_dungeon_badges recalcule les records de tous les donjons :
// on garde le résultat en mémoire quelques secondes et on déduplique les appels concurrents.
export const ALL_BADGES_CACHE_TTL_MS = 30_000;
let allBadgesCache: { at: number; records: DungeonBadgeRecord[] } | null = null;
let allBadgesInFlight: Promise<DungeonBadgeRecord[]> | null = null;
let allBadgesGeneration = 0;

export function resetAllDungeonBadgesCache() {
	allBadgesGeneration += 1;
	allBadgesCache = null;
	allBadgesInFlight = null;
}

export async function getDungeonBadges(supabase: App.Locals['supabase'], encounterId: string): Promise<DungeonBadges> {
	if (!supabase) return emptyDungeonBadges();
	const { data, error: failure } = await supabase.rpc('get_dungeon_badges', { p_encounter_id: encounterId });
	if (failure) error(503, 'Les badges du donjon sont temporairement indisponibles.');
	const parsed = dungeonBadgesSchema.safeParse(data ?? {});
	if (!parsed.success) error(503, 'Les badges du donjon sont temporairement indisponibles.');
	return parsed.data;
}

async function fetchAllDungeonBadges(supabase: Supabase): Promise<DungeonBadgeRecord[]> {
	const { data, error: failure } = await supabase.rpc('get_all_dungeon_badges');
	if (failure) error(503, 'Les badges des donjons sont temporairement indisponibles.');
	const parsed = dungeonBadgeRecordsSchema.safeParse(data ?? []);
	if (!parsed.success) error(503, 'Les badges des donjons sont temporairement indisponibles.');
	return parsed.data;
}

export async function getAllDungeonBadges(supabase: App.Locals['supabase']): Promise<DungeonBadgeRecord[]> {
	if (!supabase) return [];
	if (allBadgesCache && Date.now() - allBadgesCache.at < ALL_BADGES_CACHE_TTL_MS) return allBadgesCache.records;
	if (!allBadgesInFlight) {
		const generation = allBadgesGeneration;
		let pending: Promise<DungeonBadgeRecord[]> | null = null;
		pending = fetchAllDungeonBadges(supabase)
			.then((records) => {
				// Une invalidation pendant l'appel ne doit pas réécrire un résultat antérieur à la mutation.
				if (generation === allBadgesGeneration) allBadgesCache = { at: Date.now(), records };
				return records;
			})
			.finally(() => {
				if (allBadgesInFlight === pending) allBadgesInFlight = null;
			});
		allBadgesInFlight = pending;
	}
	return allBadgesInFlight;
}

export function attachFightBadges<T extends { id: string }>(fights: T[], records: readonly DungeonBadgeRecord[]): (T & { badges: FightBadge[] })[] {
	const byFight = badgesByFight(records);
	return fights.map((fight) => ({ ...fight, badges: byFight.get(fight.id) ?? [] }));
}
