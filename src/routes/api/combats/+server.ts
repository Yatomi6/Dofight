import { json } from '@sveltejs/kit';
import { filterFights, filterSchema } from '#lib/catalogue.js';
import { listFights } from '#lib/server/catalogue.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, url }) => {
	const kind = url.searchParams.get('kind');
	if (kind && kind !== 'Donjon') return json({ fights: [], total: 0 });
	const parsed = filterSchema.safeParse({
		q: url.searchParams.get('q') ?? undefined,
		member: url.searchParams.get('member') ?? undefined,
		donjon: url.searchParams.get('donjon') ?? undefined,
		achievement: url.searchParams.get('achievement') ?? undefined
	});
	if (!parsed.success) return json({ error: 'Filtres invalides.' }, { status: 400 });
	const fights = filterFights(await listFights(locals.supabase), parsed.data);
	return json({ fights, total: fights.length });
};
