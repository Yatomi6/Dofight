import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, url }) => {
	const code = url.searchParams.get('code');
	const tokenHash = url.searchParams.get('token_hash');
	if (locals.supabase) {
		if (code) {
			const { error } = await locals.supabase.auth.exchangeCodeForSession(code);
			if (!error) redirect(303, '/compte');
		} else if (tokenHash && url.searchParams.get('type') === 'email') {
			const { error } = await locals.supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'email' });
			if (!error) redirect(303, '/compte');
		}
	}
	redirect(303, '/connexion?confirmation=error');
};
