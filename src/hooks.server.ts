import { createServerClient } from '@supabase/ssr';
import {
	SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_ANON_KEY,
	NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, NEXT_PUBLIC_SUPABASE_ANON_KEY
} from '$app/env/private';
import type { Handle } from '@sveltejs/kit/hooks';

export const handle: Handle = async ({ event, resolve }) => {
	const url = SUPABASE_URL || NEXT_PUBLIC_SUPABASE_URL;
	const key = SUPABASE_PUBLISHABLE_KEY || NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
		SUPABASE_ANON_KEY || NEXT_PUBLIC_SUPABASE_ANON_KEY;
	const supabase = url && key
		? createServerClient(url, key, {
			cookies: {
				getAll: () => event.cookies.getAll(),
				setAll: (cookies) => {
					for (const { name, value, options } of cookies) {
						event.cookies.set(name, value, { ...options, path: '/', httpOnly: true, secure: event.url.protocol === 'https:' });
					}
				}
			}
		})
		: null;

	event.locals.supabase = supabase;
	let userPromise: ReturnType<App.Locals['getUser']> | undefined;
	event.locals.getUser = () => userPromise ??= (async () => {
		if (!supabase) return null;
		const { data, error } = await supabase.auth.getUser();
		return error ? null : data.user;
	})();
	const response = await resolve(event);
	// Les réponses HTML peuvent contenir des informations de session.
	if (supabase && response.headers.get('content-type')?.includes('text/html')) {
		response.headers.set('cache-control', 'private, no-store');
	}
	return response;
};
