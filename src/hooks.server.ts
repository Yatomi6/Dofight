import { createServerClient } from '@supabase/ssr';
import { dev } from '$app/env';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_ANON_KEY, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, NEXT_PUBLIC_SUPABASE_ANON_KEY, ERROR_WEBHOOK_URL } from '$app/env/private';
import type { Handle, HandleServerError } from '@sveltejs/kit/hooks';
import { hasAuthSessionCookie, isDiscordUser } from '#lib/auth.js';
import { reportServerError, serverErrorSummary } from '#lib/server/monitoring.js';

function contentSecurityPolicy(supabaseUrl: string, pathname = '/') {
	const localSupabase = /^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?$/i.test(supabaseUrl);
	// Les publicités tierces (iframe et bannières) ne sont autorisées que sur la page de soutien.
	const supportPage = pathname === '/soutenir' || pathname.startsWith('/soutenir/');
	// Le formulaire de connexion redirige vers Supabase Auth puis Discord OAuth. La CSP
	// du document reste celle de la page d’origine après une navigation cliente vers /connexion.
	const authFormSources = ` https://*.supabase.co https://discord.com${localSupabase ? ' http://127.0.0.1:* http://localhost:*' : ''}`;
	const supportSources = supportPage ? ' https:' : '';
	const adsenseSources = supportPage ? ' https://pagead2.googlesyndication.com https://*.googlesyndication.com https://adservice.google.com https://*.doubleclick.net' : '';
	return [
		"default-src 'self'",
		"base-uri 'self'",
		"object-src 'none'",
		"frame-ancestors 'none'",
		`form-action 'self'${authFormSources}`,
		`img-src 'self' data: blob: https://api.dofindex.com https://*.supabase.co https://cdn.discordapp.com${localSupabase ? ' http://127.0.0.1:*' : ''}${supportSources}`,
		"media-src 'self' https:",
		`frame-src https://www.youtube-nocookie.com https://www.dailymotion.com https://geo.dailymotion.com${supportSources}`,
		"style-src 'self' 'unsafe-inline'",
		`script-src 'self' 'unsafe-inline'${adsenseSources}`,
		`connect-src 'self' https://*.supabase.co wss://*.supabase.co${dev ? ' ws:' : ''}${localSupabase ? ' http://127.0.0.1:*' : ''}${adsenseSources}`,
		"font-src 'self'",
		'upgrade-insecure-requests'
	].join('; ');
}

export const handle: Handle = async ({ event, resolve }) => {
	const url = SUPABASE_URL || NEXT_PUBLIC_SUPABASE_URL;
	const key = SUPABASE_PUBLISHABLE_KEY || NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || SUPABASE_ANON_KEY || NEXT_PUBLIC_SUPABASE_ANON_KEY;
	const supabase =
		url && key
			? createServerClient(url, key, {
					cookies: {
						getAll: () => event.cookies.getAll(),
						setAll: (cookies) => {
							for (const { name, value, options } of cookies) {
								event.cookies.set(name, value, {
									...options,
									path: '/',
									httpOnly: true,
									sameSite: 'lax',
									secure: event.url.protocol === 'https:'
								});
							}
						}
					}
				})
			: null;

	event.locals.supabase = supabase;
	const hasSessionCookie = hasAuthSessionCookie(event.cookies.getAll());
	let userPromise: ReturnType<App.Locals['getUser']> | undefined;
	event.locals.getUser = () =>
		(userPromise ??= (async () => {
			if (!supabase || !hasSessionCookie) return null;
			const { data, error } = await supabase.auth.getUser();
			return error || !isDiscordUser(data.user) ? null : data.user;
		})());
	const response = await resolve(event);
	// Les réponses HTML peuvent contenir des informations de session.
	if (supabase && response.headers.get('content-type')?.includes('text/html')) {
		response.headers.set('cache-control', 'private, no-store');
	}
	response.headers.set('content-security-policy', contentSecurityPolicy(url ?? '', event.url.pathname));
	response.headers.set('x-content-type-options', 'nosniff');
	response.headers.set('referrer-policy', 'strict-origin-when-cross-origin');
	response.headers.set('permissions-policy', 'camera=(), microphone=(), geolocation=(), payment=()');
	response.headers.set('x-frame-options', 'DENY');
	response.headers.set('cross-origin-opener-policy', 'same-origin-allow-popups');
	return response;
};

export const handleError: HandleServerError = async ({ kind, error, event }) => {
	const summary = serverErrorSummary(kind, error);
	if (!summary) return;
	try {
		await reportServerError(
			{
				status: summary.status,
				method: event.request.method,
				path: event.url.pathname,
				routeId: event.route.id ?? null,
				error: summary.detail
			},
			{ webhookUrl: ERROR_WEBHOOK_URL }
		);
	} catch {
		// Le hook d’erreur ne doit jamais lever.
	}
};
