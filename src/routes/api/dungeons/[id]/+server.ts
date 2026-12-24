import { json } from '@sveltejs/kit';
import { getDungeonDetails } from '#lib/server/catalogue.js';
import { enforceRateLimit } from '#lib/server/rateLimit.js';
import type { RequestHandler } from './$types';

const idPattern = /^[a-z0-9-]{1,100}$/;

export const GET: RequestHandler = async (event) => {
	const limited = await enforceRateLimit(event, 'detail');
	if (limited) return limited;
	const { locals, params } = event;
	if (!idPattern.test(params.id)) return json({ error: 'Donjon introuvable.' }, { status: 404 });
	const details = await getDungeonDetails(locals.supabase, params.id);
	if (!details) return json({ error: 'Donjon introuvable.' }, { status: 404 });
	return json(details, {
		headers: { 'cache-control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=600' }
	});
};
