import { fail, redirect } from '@sveltejs/kit';
import { OAUTH_NEXT_COOKIE, OAUTH_NEXT_COOKIE_MAX_AGE, OAUTH_NEXT_COOKIE_PATH, OAUTH_TERMS_COOKIE, type AllowedOAuthProvider } from '#lib/auth.js';
import { TERMS_UPDATED_LABEL, TERMS_VERSION } from '#lib/legal.js';
import { safeNextPath } from '#lib/navigation.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const next = safeNextPath(url.searchParams.get('next'));
	if (await locals.getUser()) redirect(303, next);
	return {
		callbackFailed: url.searchParams.has('erreur'),
		signupsSuspended: Boolean(locals.siteSettings?.suspendSignups),
		signupBlocked: url.searchParams.has('inscriptions'),
		next,
		termsVersion: TERMS_VERSION,
		termsUpdatedLabel: TERMS_UPDATED_LABEL
	};
};

const providerLabels: Record<AllowedOAuthProvider, string> = {
	discord: 'Discord',
	google: 'Google'
};

function startOAuth(provider: AllowedOAuthProvider) {
	return async ({ request, locals, url, cookies }: Parameters<NonNullable<Actions[keyof Actions]>>[0]) => {
		const form = await request.formData();
		const next = safeNextPath(form.get('next') as string | null);
		if (form.get('acceptTerms') !== 'on') {
			return fail(400, {
				message: 'Tu dois accepter les conditions générales et la politique de confidentialité.',
				next
			});
		}
		if (!locals.supabase) return fail(503, { message: 'Les comptes seront disponibles une fois la base connectée.', next });
		const cookieOptions = {
			path: OAUTH_NEXT_COOKIE_PATH,
			httpOnly: true,
			sameSite: 'lax' as const,
			secure: url.protocol === 'https:',
			maxAge: OAUTH_NEXT_COOKIE_MAX_AGE
		};
		cookies.set(OAUTH_NEXT_COOKIE, next, cookieOptions);
		cookies.set(OAUTH_TERMS_COOKIE, TERMS_VERSION, cookieOptions);
		const { data, error } = await locals.supabase.auth.signInWithOAuth({
			provider,
			options: { redirectTo: new URL('/auth/callback', url.origin).href }
		});
		if (error || !data?.url) {
			cookies.delete(OAUTH_NEXT_COOKIE, { path: OAUTH_NEXT_COOKIE_PATH });
			cookies.delete(OAUTH_TERMS_COOKIE, { path: OAUTH_NEXT_COOKIE_PATH });
			return fail(503, { message: `Connexion ${providerLabels[provider]} indisponible pour le moment. Réessaie plus tard.`, next });
		}
		redirect(303, data.url, { external: true });
	};
}

export const actions: Actions = {
	discord: startOAuth('discord'),
	google: startOAuth('google')
};
