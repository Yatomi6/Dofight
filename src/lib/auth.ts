export const OAUTH_NEXT_COOKIE = 'dofight_oauth_next';
export const OAUTH_TERMS_COOKIE = 'dofight_oauth_terms';
export const OAUTH_NEXT_COOKIE_PATH = '/auth/callback';
export const OAUTH_NEXT_COOKIE_MAX_AGE = 600;
export const ALLOWED_OAUTH_PROVIDERS = ['discord', 'google'] as const;
export type AllowedOAuthProvider = (typeof ALLOWED_OAUTH_PROVIDERS)[number];

type OAuthUserLike = { app_metadata?: Record<string, unknown> | null } | null | undefined;

export function isAllowedOAuthProvider(value: unknown): value is AllowedOAuthProvider {
	return typeof value === 'string' && (ALLOWED_OAUTH_PROVIDERS as readonly string[]).includes(value);
}

// Évite un appel réseau auth.getUser() sur les pages publiques sans session Supabase.
export function hasAuthSessionCookie(cookies: readonly { name: string }[]): boolean {
	return cookies.some(({ name }) => /^sb-.+-auth-token(?:\.\d+)?$/.test(name));
}

export function isAllowedOAuthUser(user: OAuthUserLike): boolean {
	const metadata = user?.app_metadata;
	if (!metadata) return false;
	const provider = metadata.provider;
	const providers = metadata.providers;
	const providerAllowed = provider === undefined || isAllowedOAuthProvider(provider);
	const providersAllowed = Array.isArray(providers) && providers.length > 0 && providers.every((entry) => isAllowedOAuthProvider(entry));
	if (provider === undefined) return providersAllowed;
	if (Array.isArray(providers) && providers.length > 0) return providerAllowed && providersAllowed;
	return isAllowedOAuthProvider(provider);
}

export function oauthProviderLabel(user: OAuthUserLike): string {
	const provider = user?.app_metadata?.provider;
	if (provider === 'google') return 'Google';
	if (provider === 'discord') return 'Discord';
	return 'un fournisseur externe';
}
