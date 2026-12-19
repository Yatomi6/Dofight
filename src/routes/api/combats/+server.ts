import { json } from '@sveltejs/kit';
import { filterSchema, type FightSort } from '#lib/catalogue.js';
import { LIBRARY_PAGE_SIZE, listFightsPage } from '#lib/server/catalogue.js';
import type { RequestHandler } from './$types';

const shape = filterSchema.shape;
const pick = <T>(schema: { safeParse: (value: unknown) => { success: true; data: T } | { success: false } }, value: string | null, fallback: T): T => {
	const parsed = schema.safeParse(value ?? undefined);
	return parsed.success ? parsed.data : fallback;
};

export const GET: RequestHandler = async ({ locals, url }) => {
	const kind = url.searchParams.get('kind');
	if (kind && kind !== 'Donjon') return json({ fights: [], total: 0, page: 1, limit: LIBRARY_PAGE_SIZE });
	const filters = {
		q: pick(shape.q, url.searchParams.get('q'), ''),
		member: pick(shape.member, url.searchParams.get('member'), ''),
		donjon: pick(shape.donjon, url.searchParams.get('donjon'), ''),
		achievement: pick(shape.achievement, url.searchParams.get('achievement'), '')
	};
	const tri: FightSort = url.searchParams.get('tri') === 'ancien' ? 'ancien' : 'recent';
	const pageRaw = Number(url.searchParams.get('page') ?? '1');
	const page = Number.isInteger(pageRaw) && pageRaw >= 1 ? Math.min(pageRaw, 10000) : 1;
	const limitRaw = Number(url.searchParams.get('limit') ?? String(LIBRARY_PAGE_SIZE));
	const limit = Number.isInteger(limitRaw) && limitRaw >= 1 ? Math.min(limitRaw, 50) : LIBRARY_PAGE_SIZE;
	const result = await listFightsPage(locals.supabase, { ...filters, tri }, page, limit);
	return json({ fights: result.fights, total: result.total, page: result.page, limit });
};
