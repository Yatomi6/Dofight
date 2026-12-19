import { json } from '@sveltejs/kit';
import { listFightSuggestions, parseLibraryFilters } from '#lib/server/catalogue.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, url }) => {
	const result = await listFightSuggestions(locals.supabase, parseLibraryFilters(url.searchParams));
	return json(result, { headers: { 'cache-control': 'public, max-age=10, s-maxage=30, stale-while-revalidate=120' } });
};
