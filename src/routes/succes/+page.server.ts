import { z } from 'zod';
import { listPublicAchievements } from '#lib/server/explore.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const parsedQuery = z.string().trim().max(120).catch('').parse(url.searchParams.get('q') ?? '');
	const parsedPage = Number(url.searchParams.get('page') ?? '1');
	const page = Number.isInteger(parsedPage) && parsedPage >= 1 ? Math.min(parsedPage, 10000) : 1;
	const result = await listPublicAchievements(locals.supabase, parsedQuery, page);
	return { q: parsedQuery, ...result };
};
