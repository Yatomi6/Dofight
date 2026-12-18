import { json } from '@sveltejs/kit';
import { filterFights, filterSchema } from '#lib/catalogue.js';
import { listFights } from '#lib/server/catalogue.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, url }) => {
	const parsed = filterSchema.safeParse({
		q: url.searchParams.get('q') ?? undefined,
		kind: url.searchParams.get('kind') ?? undefined,
		member: url.searchParams.get('member') ?? undefined
	});
	if (!parsed.success) return json({ error: 'Filtres invalides.' }, { status: 400 });
	const fights = filterFights(await listFights(locals.supabase), parsed.data);
	return json({ fights, total: fights.length });
};
