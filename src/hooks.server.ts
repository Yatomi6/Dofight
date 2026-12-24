import { createServerClient } from '@supabase/ssr';
import { dev } from '$app/env';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_ANON_KEY, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, NEXT_PUBLIC_SUPABASE_ANON_KEY, ERROR_WEBHOOK_URL } from '$app/env/private';
import type { Handle, HandleServerError } from '@sveltejs/kit/hooks';
import { hasAuthSessionCookie, isAllowedOAuthUser } from '#lib/auth.js';
import { buildContentSecurityPolicy, extendContentSecurityPolicy, type CspExtraOptions } from '#lib/csp.js';
import { isAdmin } from '#lib/server/admin.js';
import { incidentOperation, reportServerError, serverErrorSummary } from '#lib/server/monitoring.js';
import { enforceFormRateLimit } from '#lib/server/rateLimit.js';
import { DEFAULT_SITE_SETTINGS, isFullMaintenanceBlocked, loadSiteSettings, maintenancePageMessage, needsAdminCheckForRequest, renderRestrictionPage, writeBlockMessageForRequest } from '#lib/server/siteSettings.js';

async function boundedBodySize(request: Request) {
	const reader = request.body?.getReader();
	if (!reader) return 0;
	let size = 0;
	try {
		while (size <= 4500000) {
			const chunk = await reader.read();
			if (chunk.done) return size;
			size += chunk.value.byteLength;
		}
		void reader.cancel().catch(() => {});
		return size;
	} finally {
		reader.releaseLock();
	}
}
function isLocalSupabase(supabaseUrl: string): boolean {
	return /^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?$/i.test(supabaseUrl);
}

function restrictionResponse(title: string, message: string, pathname: string, supabaseUrl: string, hasSupabase: boolean, secure: boolean): Response {
	const response = new Response(renderRestrictionPage(title, message), {
		status: 503,
		headers: {
			'content-type': 'text/html; charset=utf-8',
			'cache-control': 'no-store',
			'retry-after': '300'
		}
	});
	return applySecurityHeaders(response, pathname, supabaseUrl, hasSupabase, secure);
}

function applySecurityHeaders(response: Response, pathname: string, supabaseUrl: string, hasSupabase: boolean, secure: boolean): Response {
	const options: CspExtraOptions = { localSupabase: isLocalSupabase(supabaseUrl), dev, https: secure };
	const existingPolicy = response.headers.get('content-security-policy');
	// SvelteKit génère la CSP avec les nonces des scripts et styles ; on la complète par route.
	response.headers.set('content-security-policy', existingPolicy ? extendContentSecurityPolicy(existingPolicy, pathname, options) : buildContentSecurityPolicy(pathname, options));
	// Les réponses HTML peuvent contenir des informations de session.
	if (hasSupabase && response.headers.get('content-type')?.includes('text/html')) {
		response.headers.set('cache-control', 'private, no-store');
	}
	response.headers.set('x-content-type-options', 'nosniff');
	response.headers.set('referrer-policy', 'strict-origin-when-cross-origin');
	response.headers.set('permissions-policy', 'camera=(), microphone=(), geolocation=(), payment=()');
	response.headers.set('x-frame-options', 'DENY');
	response.headers.set('cross-origin-opener-policy', 'same-origin-allow-popups');
	return response;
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
	const secure = event.url.protocol === 'https:';
	const method = event.request.method.toUpperCase();
	const pathname = event.url.pathname;
	const isWrite = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS';
	const respondLimited = async (response: Response) => {
		await reportServerError({ status: response.status, method, path: '', routeId: event.route.id, operation: incidentOperation(event.route.id, event.url.searchParams, response.status), error: null }, { webhookUrl: ERROR_WEBHOOK_URL });
		return applySecurityHeaders(response, pathname, url ?? '', Boolean(supabase), secure);
	};
	const isAuthPath = pathname === '/connexion' || pathname.startsWith('/auth/');
	// Le retour OAuth est un GET : on limite aussi les requêtes /auth/* pour freiner les tentatives de code.
	if (isWrite || (method === 'GET' && pathname.startsWith('/auth/'))) {
		const limited = await enforceFormRateLimit(event, isAuthPath ? 'auth' : 'write');
		if (limited) return respondLimited(limited);
	}
	const hasSessionCookie = hasAuthSessionCookie(event.cookies.getAll());
	let userPromise: ReturnType<App.Locals['getUser']> | undefined;
	event.locals.getUser = () =>
		(userPromise ??= (async () => {
			if (!supabase || !hasSessionCookie) return null;
			const { data, error } = await supabase.auth.getUser();
			return error || !isAllowedOAuthUser(data.user) ? null : data.user;
		})());
	if (isWrite && supabase && !(pathname === '/compte' && event.url.search === '?/logout') && (await event.locals.getUser())) {
		// Une taille absente ne doit pas permettre d'ignorer le volume envoyé.
		const declared = event.request.headers.get('content-length');
		const size = declared === null && event.request.body ? await boundedBodySize(event.request.clone()) : Number(declared);
		if (!Number.isSafeInteger(size) || size < 0 || size > 4500000) return applySecurityHeaders(new Response('Envoi trop volumineux.', { status: 413 }), pathname, url ?? '', true, secure);
		const budget = await supabase.rpc('consume_write_budget', { p_bytes: size });
		if (budget.error || budget.data !== true) return respondLimited(new Response(budget.error ? 'Service indisponible.' : 'Trop de requêtes. Réessaie dans une minute.', { status: budget.error ? 503 : 429, headers: { 'retry-after': '60', 'cache-control': 'no-store' } }));
	}
	const settings = pathname === '/api/health' ? DEFAULT_SITE_SETTINGS : await loadSiteSettings(supabase);
	event.locals.siteSettings = settings;
	let adminPromise: Promise<boolean> | undefined;
	const checkAdmin = () => (adminPromise ??= (async () => Boolean(supabase && (await event.locals.getUser()) && (await isAdmin(event.locals))))());
	const isAdminUser = needsAdminCheckForRequest(settings, method, pathname, event.url.searchParams) ? await checkAdmin() : false;
	if (isFullMaintenanceBlocked(settings, pathname, isAdminUser)) {
		return restrictionResponse('Maintenance en cours', maintenancePageMessage(settings), pathname, url ?? '', Boolean(supabase), secure);
	}
	const writeBlock = writeBlockMessageForRequest({ settings, method, pathname, search: event.url.searchParams, isAdminUser });
	if (writeBlock) {
		return restrictionResponse('Modification temporairement indisponible', writeBlock, pathname, url ?? '', Boolean(supabase), secure);
	}
	const response = await resolve(event);
	const oauthFailed = pathname === '/auth/callback' && response.headers.get('location')?.includes('erreur=oauth');
	if (response.status >= 500 || oauthFailed || response.status === 429) {
		await reportServerError({ status: oauthFailed ? 401 : response.status, method, path: '', routeId: event.route.id, operation: incidentOperation(event.route.id, event.url.searchParams, response.status), error: null }, { webhookUrl: ERROR_WEBHOOK_URL });
	}
	return applySecurityHeaders(response, pathname, url ?? '', Boolean(supabase), secure);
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
				operation: incidentOperation(event.route.id, event.url.searchParams, summary.status),
				error: summary.detail
			},
			{ webhookUrl: ERROR_WEBHOOK_URL }
		);
	} catch {
		// Le hook d’erreur ne doit jamais lever.
	}
};
