// Ajouter un domaine confirmé ici pour neutraliser aussi ses sous-domaines.
// Les raccourcisseurs masquent la destination réelle et ne sont pas acceptés.
const blockedDomains: readonly string[] = ['bit.ly', 'buff.ly', 'cutt.ly', 'goo.gl', 'is.gd', 'ow.ly', 'rb.gy', 't.co', 'tinyurl.com', 'localhost'];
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

export function isSafeExternalUrl(value: string) {
	return externalDomain(value.trim()) !== '';
}
