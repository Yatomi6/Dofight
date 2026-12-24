import { json } from '@sveltejs/kit';
import { z } from 'zod';
import { listClasses, searchDungeons } from '#lib/server/catalogue.js';
import { enforceRateLimit } from '#lib/server/rateLimit.js';
import type { RequestHandler } from './$types';

const paramsSchema = z.object({
	q: z.string().trim().max(120).default(''),
	limit: z.coerce.number().int().min(1).max(50).default(20),
	offset: z.coerce.number().int().min(0).max(100000).default(0)
});

export const GET: RequestHandler = async (event) => {
	const limited = await enforceRateLimit(event, 'catalogue');
	if (limited) return limited;
	const { locals, url } = event;
	const parsed = paramsSchema.safeParse({
		q: url.searchParams.get('q') ?? undefined,
		limit: url.searchParams.get('limit') ?? undefined,
		offset: url.searchParams.get('offset') ?? undefined
	});
	if (!parsed.success) return json({ error: 'Paramètres invalides.' }, { status: 400 });
	const [classes, dungeons] = await Promise.all([listClasses(locals.supabase), searchDungeons(locals.supabase, parsed.data.q, parsed.data.limit, parsed.data.offset)]);
	return json(
		{
			classes,
			dungeons: dungeons.dungeons,
			total: dungeons.total,
			limit: parsed.data.limit,
			offset: parsed.data.offset
		},
		{ headers: { 'cache-control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=600' } }
	);
};
