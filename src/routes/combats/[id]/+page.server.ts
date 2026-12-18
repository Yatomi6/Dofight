import { error } from '@sveltejs/kit';
import { getFight } from '#lib/server/catalogue.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	const fight = await getFight(locals.supabase, params.id);
	if (!fight) error(404, 'Combat introuvable');
	return { fight };
};
