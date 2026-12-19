import { redirect } from '@sveltejs/kit';
import { OAUTH_NEXT_COOKIE, OAUTH_NEXT_COOKIE_PATH } from '#lib/auth.js';
import { safeNextPath } from '#lib/navigation.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, url, cookies }) => {
	const code = url.searchParams.get('code');
	const next = safeNextPath(cookies.get(OAUTH_NEXT_COOKIE));
	cookies.delete(OAUTH_NEXT_COOKIE, { path: OAUTH_NEXT_COOKIE_PATH });
	if (code && locals.supabase && !url.searchParams.has('error')) {
		const { error } = await locals.supabase.auth.exchangeCodeForSession(code);
		if (!error) redirect(303, next);
	}
	redirect(303, '/connexion?erreur=discord');
};
