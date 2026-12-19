import { json } from '@sveltejs/kit';
import { getDungeonDetails } from '#lib/server/catalogue.js';
import type { RequestHandler } from './$types';

const idPattern = /^[a-z0-9-]{1,100}$/;

export const GET: RequestHandler = async ({ locals, params }) => {
	if (!idPattern.test(params.id)) return json({ error: 'Donjon introuvable.' }, { status: 404 });
	const details = await getDungeonDetails(locals.supabase, params.id, false);
	if (!details) return json({ error: 'Donjon introuvable.' }, { status: 404 });
	return json(details, { headers: { 'cache-control': 'public, max-age=60, stale-while-revalidate=300' } });
};
