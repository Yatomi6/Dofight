export const OAUTH_NEXT_COOKIE = 'dofight_oauth_next';
export const OAUTH_TERMS_COOKIE = 'dofight_oauth_terms';
export const OAUTH_NEXT_COOKIE_PATH = '/auth/callback';
export const OAUTH_NEXT_COOKIE_MAX_AGE = 600;

type DiscordUserLike = { app_metadata?: Record<string, unknown> | null } | null | undefined;

// Évite un appel réseau auth.getUser() sur les pages publiques sans session Supabase.
export function hasAuthSessionCookie(cookies: readonly { name: string }[]): boolean {
	return cookies.some(({ name }) => /^sb-.+-auth-token(?:\.\d+)?$/.test(name));
}

export function isDiscordUser(user: DiscordUserLike): boolean {
	const metadata = user?.app_metadata;
	if (!metadata) return false;
	if (metadata.provider === 'discord') return true;
	const providers = metadata.providers;
	return Array.isArray(providers) && providers.length > 0 && providers.every((provider) => provider === 'discord');
}
