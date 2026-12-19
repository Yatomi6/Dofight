import { LEADERBOARD_PERIODS, parseLeaderboardPeriod } from '#lib/explore.js';
import { getLeaderboard } from '#lib/server/explore.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const period = parseLeaderboardPeriod(url.searchParams.get('periode'));
	const rows = await getLeaderboard(locals.supabase, period);
	return { period, periods: LEADERBOARD_PERIODS, rows };
};
