import { redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { listPublicDungeons } from '#lib/server/catalogue.js';
import { getDungeonMapUrl } from '#lib/server/gameArt.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const parsedQuery = z
		.string()
		.trim()
		.max(120)
		.catch('')
		.parse(url.searchParams.get('q') ?? '');
	const parsedPage = Number(url.searchParams.get('page') ?? '1');
	const page = Number.isInteger(parsedPage) && parsedPage >= 1 ? Math.min(parsedPage, 10000) : 1;
	const result = await listPublicDungeons(locals.supabase, parsedQuery, page);
	if (result.page !== page) {
		const params = new URLSearchParams();
		if (parsedQuery) params.set('q', parsedQuery);
		if (result.page > 1) params.set('page', String(result.page));
		const query = params.toString();
		redirect(307, '/donjons' + (query ? '?' + query : ''));
	}
	return { q: parsedQuery, ...result, dungeons: result.dungeons.map((dungeon) => ({ ...dungeon, mapUrl: getDungeonMapUrl(dungeon.id) })) };
};
