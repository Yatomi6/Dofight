export function safeNextPath(value: string | null | undefined, fallback = '/compte'): string {
	if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return fallback;
	if (value === '/connexion' || value.startsWith('/connexion?') || value.startsWith('/connexion/')) return fallback;
	for (const character of value) {
		const code = character.charCodeAt(0);
		if (code < 32 || code === 127) return fallback;
	}
	return value;
}

export function loginHref(pathname: string, search = ''): string {
	const path = pathname.startsWith('/') ? pathname + search : '/compte';
	if (path === '/connexion' || path.startsWith('/connexion?') || path.startsWith('/connexion/')) return '/connexion';
	return '/connexion?next=' + encodeURIComponent(path);
}
