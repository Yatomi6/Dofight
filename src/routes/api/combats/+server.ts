import { json } from '@sveltejs/kit';
import { isPublicFightKind } from '#lib/catalogue.js';
import { LIBRARY_PAGE_SIZE, listFightsPage, parseLibraryFilters, parsePageParam } from '#lib/server/catalogue.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, url }) => {
	const kind = url.searchParams.get('kind');
	if (kind && !isPublicFightKind(kind)) return json({ fights: [], total: 0, page: 1, limit: LIBRARY_PAGE_SIZE });
	const filters = parseLibraryFilters(url.searchParams);
	const page = parsePageParam(url.searchParams);
	const limitRaw = Number(url.searchParams.get('limit') ?? String(LIBRARY_PAGE_SIZE));
	const limit = Number.isInteger(limitRaw) && limitRaw >= 1 ? Math.min(limitRaw, 50) : LIBRARY_PAGE_SIZE;
	const result = await listFightsPage(locals.supabase, filters, page, limit);
	return json({ fights: result.fights, total: result.total, page: result.page, limit });
};
