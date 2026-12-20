import { error } from '@sveltejs/kit';
import { buildAccountExport } from '#lib/server/accountExport.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals }) => {
	const user = await locals.getUser();
	const supabase = locals.supabase;
	if (!user || !supabase) error(401, 'Connecte-toi pour exporter tes données.');
	const payload = await buildAccountExport(supabase, user.id);
	return new Response(JSON.stringify(payload, null, 2), {
		headers: {
			'content-type': 'application/json; charset=utf-8',
			'content-disposition': 'attachment; filename="dofight-donnees.json"',
			'cache-control': 'no-store'
		}
	});
};
