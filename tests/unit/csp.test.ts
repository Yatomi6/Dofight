import { describe, expect, it } from 'vitest';
import { BASE_CSP_DIRECTIVES, BASE_IMAGE_HOSTS, buildContentSecurityPolicy, extendContentSecurityPolicy, extraCspDirectives, GOOGLE_ADS_FRAME_SOURCES, GOOGLE_ADS_SCRIPT_SOURCES, hostMatchesAllowlist, sourceUrlMatchesHosts, SUPPORT_FRAME_HOSTS, SUPPORT_IMAGE_HOSTS } from '../../src/lib/csp.js';

function directive(policy: string, name: string): string {
	return policy.split('; ').find((part) => part === name || part.startsWith(name + ' ')) ?? '';
}

describe('politique de sécurité du contenu (CSP)', () => {
	it('la base n’autorise ni unsafe-inline ni les domaines publicitaires', () => {
		const scriptSrc = BASE_CSP_DIRECTIVES['script-src'];
		const styleSrc = BASE_CSP_DIRECTIVES['style-src'];
		expect(scriptSrc).not.toContain('unsafe-inline');
		expect(styleSrc).not.toContain('unsafe-inline');
		expect(BASE_CSP_DIRECTIVES['style-src-attr']).toEqual(['unsafe-hashes', 'sha256-S8qMpvofolR8Mpjy4kQvEm7m1q8clzU4dfDH0AmvZjo=']);
		expect(BASE_CSP_DIRECTIVES['script-src-attr']).toEqual(['unsafe-hashes', 'sha256-7dQwUgLau1NFCCGjfn9FsYptB6ZtWxJin6VohGIu20I=']);
		expect(JSON.stringify(BASE_CSP_DIRECTIVES)).not.toContain('http:');
		expect(JSON.stringify(BASE_CSP_DIRECTIVES)).not.toContain('googlesyndication');
		expect(BASE_CSP_DIRECTIVES['frame-src']).not.toContain('https:');
		expect(BASE_CSP_DIRECTIVES['img-src']).not.toContain('https:');
		expect(buildContentSecurityPolicy('/')).not.toContain('unsafe-inline');
		expect(directive(buildContentSecurityPolicy('/'), 'upgrade-insecure-requests')).toBe('upgrade-insecure-requests');
	});

	it('n’élargit les sources publicitaires que sur /soutenir', () => {
		const support = buildContentSecurityPolicy('/soutenir');
		const library = buildContentSecurityPolicy('/combats');
		expect(directive(support, 'script-src')).toContain('https://pagead2.googlesyndication.com');
		expect(directive(support, 'script-src')).toContain('https://fundingchoicesmessages.google.com');
		expect(directive(support, 'frame-src')).toContain('https://googleads.g.doubleclick.net');
		expect(directive(support, 'frame-src')).toContain('https://*.googlesyndication.com');
		expect(directive(support, 'frame-src').split(' ')).not.toContain('https:');
		expect(directive(support, 'img-src')).toContain('https://*.googlesyndication.com');
		expect(directive(support, 'img-src').split(' ')).not.toContain('https:');
		expect(directive(support, 'connect-src')).toContain('https://*.doubleclick.net');
		expect(directive(buildContentSecurityPolicy('/soutenir/merci'), 'script-src')).toContain('https://pagead2.googlesyndication.com');
		expect(library).not.toContain('googlesyndication');
		expect(directive(library, 'frame-src').split(' ')).not.toContain('https:');
		expect(extraCspDirectives('/combats')).toEqual({});
		// Source unique : chaque hôte autorisé par la validation admin est présent dans la CSP de /soutenir.
		const supportExtras = extraCspDirectives('/soutenir');
		expect(supportExtras['frame-src']).toEqual(GOOGLE_ADS_FRAME_SOURCES);
		for (const host of SUPPORT_FRAME_HOSTS) expect(supportExtras['frame-src']).toContain(`https://${host}`);
		for (const host of SUPPORT_IMAGE_HOSTS) expect(directive(support, 'img-src')).toContain(`https://${host}`);
		for (const source of GOOGLE_ADS_SCRIPT_SOURCES) expect(directive(support, 'script-src')).toContain(source);
		for (const host of BASE_IMAGE_HOSTS) expect(BASE_CSP_DIRECTIVES['img-src']).toContain(`https://${host}`);
	});

	it('ajoute les sources locales (Supabase local, HMR) sans toucher aux autres routes', () => {
		const local = extraCspDirectives('/combats', { localSupabase: true });
		expect(local['img-src']).toContain('http://127.0.0.1:*');
		expect(local['connect-src']).toContain('http://127.0.0.1:*');
		expect(local['form-action']).toContain('http://127.0.0.1:*');
		expect(extraCspDirectives('/combats', { dev: true })['connect-src']).toContain('ws:');
		expect(buildContentSecurityPolicy('/combats', { localSupabase: true })).toContain('http://127.0.0.1:*');
		expect(directive(buildContentSecurityPolicy('/combats', { localSupabase: true }), 'upgrade-insecure-requests')).toBe('');
		expect(directive(buildContentSecurityPolicy('/combats', { dev: true }), 'upgrade-insecure-requests')).toBe('');
		expect(directive(buildContentSecurityPolicy('/combats'), 'upgrade-insecure-requests')).toBe('upgrade-insecure-requests');
		expect(directive(buildContentSecurityPolicy('/combats', { https: false }), 'upgrade-insecure-requests')).toBe('');
		expect(directive(buildContentSecurityPolicy('/combats', { https: true }), 'upgrade-insecure-requests')).toBe('upgrade-insecure-requests');
	});

	it('conserve les nonces SvelteKit et fusionne sans doublon', () => {
		const generated = "default-src 'self'; script-src 'self' 'nonce-abc123'; style-src 'self' 'nonce-def456'; style-src-attr 'unsafe-hashes' 'sha256-S8qMpvofolR8Mpjy4kQvEm7m1q8clzU4dfDH0AmvZjo='; script-src-attr 'unsafe-hashes' 'sha256-7dQwUgLau1NFCCGjfn9FsYptB6ZtWxJin6VohGIu20I='; frame-ancestors 'none'";
		const extended = extendContentSecurityPolicy(generated, '/soutenir');
		expect(extended).toContain("'nonce-abc123'");
		expect(extended).toContain("'nonce-def456'");
		expect(extended).toContain('https://pagead2.googlesyndication.com');
		expect(extended).not.toContain('unsafe-inline');
		expect(extended.split(/[; ]+/)).not.toContain('https:');
		expect(extendContentSecurityPolicy(extended, '/soutenir')).toBe(extended);
		const local = extendContentSecurityPolicy(generated, '/combats', { localSupabase: true, dev: true });
		expect(local).toContain('http://127.0.0.1:*');
		expect(local).toContain('ws:');
		expect(local).not.toContain('googlesyndication');
		expect(local).not.toContain('upgrade-insecure-requests');
		expect(extended).toContain("'sha256-S8qMpvofolR8Mpjy4kQvEm7m1q8clzU4dfDH0AmvZjo='");
		const forcedUpgrade = extendContentSecurityPolicy(generated + '; upgrade-insecure-requests', '/combats', { localSupabase: true });
		expect(forcedUpgrade).not.toContain('upgrade-insecure-requests');
		expect(extendContentSecurityPolicy(generated, '/combats')).toContain('upgrade-insecure-requests');
	});
});

describe('liste blanche des hôtes publicitaires', () => {
	it('accepte les hôtes prévus et les sous-domaines wildcard', () => {
		expect(hostMatchesAllowlist('googleads.g.doubleclick.net', SUPPORT_FRAME_HOSTS)).toBe(true);
		expect(hostMatchesAllowlist('pub-123.ads.googlesyndication.com', SUPPORT_FRAME_HOSTS)).toBe(true);
		expect(hostMatchesAllowlist('fundingchoicesmessages.google.com', SUPPORT_FRAME_HOSTS)).toBe(true);
		expect(hostMatchesAllowlist('api.dofindex.com', SUPPORT_IMAGE_HOSTS)).toBe(true);
		expect(hostMatchesAllowlist('abc.supabase.co', SUPPORT_IMAGE_HOSTS)).toBe(true);
		expect(sourceUrlMatchesHosts('https://tpc.googlesyndication.com/pub.png', SUPPORT_IMAGE_HOSTS)).toBe(true);
	});

	it('refuse les domaines usurpés, les schémas non https et les identifiants dans l’URL', () => {
		expect(hostMatchesAllowlist('evilgooglesyndication.com', SUPPORT_FRAME_HOSTS)).toBe(false);
		expect(hostMatchesAllowlist('googlesyndication.com.evil.test', SUPPORT_FRAME_HOSTS)).toBe(false);
		expect(hostMatchesAllowlist('google.com.evil.test', SUPPORT_FRAME_HOSTS)).toBe(false);
		expect(sourceUrlMatchesHosts('http://googleads.g.doubleclick.net/slot', SUPPORT_FRAME_HOSTS)).toBe(false);
		expect(sourceUrlMatchesHosts('https://googleads.g.doubleclick.net@evil.test/slot', SUPPORT_FRAME_HOSTS)).toBe(false);
		expect(sourceUrlMatchesHosts('https://user:pass@googleads.g.doubleclick.net/slot', SUPPORT_FRAME_HOSTS)).toBe(false);
		expect(sourceUrlMatchesHosts('javascript:alert(1)', SUPPORT_FRAME_HOSTS)).toBe(false);
		expect(sourceUrlMatchesHosts('https://pub.exemple.fr/slot', SUPPORT_FRAME_HOSTS)).toBe(false);
		expect(sourceUrlMatchesHosts('https://partenaire.fr/pub.png', SUPPORT_IMAGE_HOSTS)).toBe(false);
	});
});
