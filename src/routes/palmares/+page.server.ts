import { groupBadgesByHolder } from '#lib/badges.js';
import { LEADERBOARD_PERIODS, parseLeaderboardPeriod } from '#lib/explore.js';
import { getAllDungeonBadges } from '#lib/server/badges.js';
import { getLeaderboard } from '#lib/server/explore.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const period = parseLeaderboardPeriod(url.searchParams.get('periode'));
	const [rows, badgeRecords] = await Promise.all([
		getLeaderboard(locals.supabase, period),
		getAllDungeonBadges(locals.supabase)
	]);
	return {
		period,
		periods: LEADERBOARD_PERIODS,
		rows,
		badgeHolders: groupBadgesByHolder(badgeRecords),
		badgeCount: badgeRecords.length
	};
};
