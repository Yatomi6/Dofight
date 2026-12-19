export const OAUTH_NEXT_COOKIE = 'dofight_oauth_next';
export const OAUTH_NEXT_COOKIE_PATH = '/auth/callback';
export const OAUTH_NEXT_COOKIE_MAX_AGE = 600;

type DiscordUserLike = { app_metadata?: Record<string, unknown> | null } | null | undefined;

export function isDiscordUser(user: DiscordUserLike): boolean {
	const metadata = user?.app_metadata;
	if (!metadata) return false;
	if (metadata.provider === 'discord') return true;
	const providers = metadata.providers;
	return Array.isArray(providers) && providers.length > 0 && providers.every((provider) => provider === 'discord');
}
