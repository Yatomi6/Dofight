import { describe, expect, it } from 'vitest';
import { ALLOWED_OAUTH_PROVIDERS, hasAuthSessionCookie, isAllowedOAuthUser } from '../../src/lib/auth.js';

describe('session Google uniquement', () => {
	it('accepte un compte Google', () => {
		expect(ALLOWED_OAUTH_PROVIDERS).toEqual(['google']);
		expect(isAllowedOAuthUser({ app_metadata: { provider: 'google', providers: ['google'] } })).toBe(true);
		expect(isAllowedOAuthUser({ app_metadata: { providers: ['google'] } })).toBe(true);
	});

	it('refuse les autres fournisseurs, les comptes e-mail, les fournisseurs mélangés et les sessions sans fournisseur', () => {
		expect(isAllowedOAuthUser({ app_metadata: { provider: 'github', providers: ['github'] } })).toBe(false);
		expect(isAllowedOAuthUser({ app_metadata: { provider: 'email', providers: ['email'] } })).toBe(false);
		expect(isAllowedOAuthUser({ app_metadata: { provider: 'email', providers: ['email', 'google'] } })).toBe(false);
		expect(isAllowedOAuthUser({ app_metadata: { provider: 'google', providers: ['google', 'github'] } })).toBe(false);
		expect(isAllowedOAuthUser({ app_metadata: {} })).toBe(false);
		expect(isAllowedOAuthUser(null)).toBe(false);
	});

	it('détecte seulement les cookies de session Supabase', () => {
		expect(hasAuthSessionCookie([{ name: 'sb-kxjwnauxlysevrqeozfv-auth-token' }])).toBe(true);
		expect(hasAuthSessionCookie([{ name: 'sb-127-auth-token.0' }, { name: 'sb-127-auth-token.1' }])).toBe(true);
		expect(hasAuthSessionCookie([{ name: 'sb-127-auth-token-code-verifier' }])).toBe(false);
		expect(hasAuthSessionCookie([{ name: 'dofight_oauth_next' }, { name: 'dofight-theme' }])).toBe(false);
		expect(hasAuthSessionCookie([])).toBe(false);
	});
});
