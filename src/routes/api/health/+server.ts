import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals }) => {
	let database = 'disabled';
	if (locals.supabase) {
		const { error } = await locals.supabase.from('classes').select('id').limit(1);
		const check = await locals.supabase.rpc('phase_b_health');
		database = error || check.error || check.data !== true ? 'error' : 'ok';
	}
	const ok = database !== 'error';
	return json({ ok, database, timestamp: new Date().toISOString() }, { status: ok ? 200 : 503, headers: { 'cache-control': 'no-store' } });
};
