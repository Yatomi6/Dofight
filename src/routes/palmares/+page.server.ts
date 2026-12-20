import { groupBadgesByHolder } from '#lib/badges.js';
import { LEADERBOARD_PERIODS, parseLeaderboardPeriod } from '#lib/explore.js';
import { getAllDungeonBadges } from '#lib/server/badges.js';
import { listDungeonOptions } from '#lib/server/catalogue.js';
import { getLeaderboard } from '#lib/server/explore.js';
import { firstBossImagesByDungeon } from '#lib/server/gameArt.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const period = parseLeaderboardPeriod(url.searchParams.get('periode'));
	const [rows, badgeRecords, dungeons] = await Promise.all([getLeaderboard(locals.supabase, period), getAllDungeonBadges(locals.supabase), listDungeonOptions(locals.supabase)]);
	return {
		period,
		periods: LEADERBOARD_PERIODS,
		rows,
		badgeHolders: groupBadgesByHolder(badgeRecords),
		badgeCount: badgeRecords.length,
		dungeonImages: firstBossImagesByDungeon(dungeons.filter((dungeon) => badgeRecords.some((badge) => badge.encounter_id === dungeon.id)))
	};
};
