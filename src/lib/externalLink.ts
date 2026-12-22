// Ajouter un domaine confirmé ici pour neutraliser aussi ses sous-domaines.
const blockedDomains: readonly string[] = [];
export function externalDomain(value: string, blocked = blockedDomains) {
	try {
		const url = new URL(value);
		const host = url.hostname.toLowerCase().replace(/\.$/, '');
		if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || blocked.some((domain) => host === domain || host.endsWith('.' + domain))) return '';
		return host;
	} catch {
		return '';
	}
}
