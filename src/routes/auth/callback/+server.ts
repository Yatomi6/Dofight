import { redirect } from '@sveltejs/kit';
import { isAllowedOAuthUser, OAUTH_NEXT_COOKIE, OAUTH_NEXT_COOKIE_PATH, OAUTH_TERMS_COOKIE } from '#lib/auth.js';
import { TERMS_VERSION } from '#lib/legal.js';
import { safeNextPath } from '#lib/navigation.js';
import { loadSiteSettings } from '#lib/server/siteSettings.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, url, cookies }) => {
	const code = url.searchParams.get('code');
	const next = safeNextPath(cookies.get(OAUTH_NEXT_COOKIE));
	const termsAccepted = cookies.get(OAUTH_TERMS_COOKIE) === TERMS_VERSION;
	cookies.delete(OAUTH_NEXT_COOKIE, { path: OAUTH_NEXT_COOKIE_PATH });
	cookies.delete(OAUTH_TERMS_COOKIE, { path: OAUTH_NEXT_COOKIE_PATH });
	if (code && locals.supabase && !url.searchParams.has('error')) {
		const { error } = await locals.supabase.auth.exchangeCodeForSession(code);
		if (!error) {
			if (termsAccepted) {
				try {
					await locals.supabase.rpc('accept_terms', { p_version: TERMS_VERSION });
				} catch {
					// L’acceptation pourra être confirmée depuis la page des conditions générales.
				}
			}
			// Inscriptions suspendues : un compte sans profil existant est déconnecté et renvoyé vers la connexion.
			const settings = locals.siteSettings ?? (await loadSiteSettings(locals.supabase));
			if (settings.suspendSignups) {
				// La session vient d’être créée : locals.getUser() peut avoir mémorisé l’absence de session avant l’échange.
				const { data: userData, error: userError } = await locals.supabase.auth.getUser();
				const user = !userError && userData.user && isAllowedOAuthUser(userData.user) ? userData.user : null;
				const { data: existingProfile, error: profileError } = user ? await locals.supabase.from('profiles').select('id').eq('id', user.id).maybeSingle() : { data: null, error: null };
				if (!user || profileError || !existingProfile) {
					await locals.supabase.auth.signOut({ scope: 'local' });
					redirect(303, '/connexion?inscriptions=1');
				}
			}
			redirect(303, next);
		}
	}
	redirect(303, '/connexion?erreur=oauth');
};
