import { redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { listPublicAchievements } from '#lib/server/explore.js';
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
	const result = await listPublicAchievements(locals.supabase, parsedQuery, page);
	if (result.page !== page) {
		const params = new URLSearchParams();
		if (parsedQuery) params.set('q', parsedQuery);
		if (result.page > 1) params.set('page', String(result.page));
		const query = params.toString();
		redirect(307, '/succes' + (query ? '?' + query : ''));
	}
	return { q: parsedQuery, ...result };
};
