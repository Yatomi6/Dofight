import { describe, expect, it } from 'vitest';
import { hasAuthSessionCookie, isAllowedOAuthUser, oauthProviderLabel } from '../../src/lib/auth.js';

describe('session OAuth Discord ou Google', () => {
	it('accepte un compte Discord ou Google', () => {
		expect(isAllowedOAuthUser({ app_metadata: { provider: 'discord', providers: ['discord'] } })).toBe(true);
		expect(isAllowedOAuthUser({ app_metadata: { providers: ['discord'] } })).toBe(true);
		expect(isAllowedOAuthUser({ app_metadata: { provider: 'google', providers: ['google'] } })).toBe(true);
		expect(isAllowedOAuthUser({ app_metadata: { providers: ['google'] } })).toBe(true);
	});

	it('refuse les comptes e-mail, les fournisseurs mélangés et les sessions sans fournisseur', () => {
		expect(isAllowedOAuthUser({ app_metadata: { provider: 'email', providers: ['email'] } })).toBe(false);
		expect(isAllowedOAuthUser({ app_metadata: { provider: 'email', providers: ['email', 'discord'] } })).toBe(false);
		expect(isAllowedOAuthUser({ app_metadata: { provider: 'discord', providers: ['discord', 'email'] } })).toBe(false);
		expect(isAllowedOAuthUser({ app_metadata: {} })).toBe(false);
		expect(isAllowedOAuthUser(null)).toBe(false);
	});

	it('nomme le fournisseur affiché sur le compte', () => {
		expect(oauthProviderLabel({ app_metadata: { provider: 'discord' } })).toBe('Discord');
		expect(oauthProviderLabel({ app_metadata: { provider: 'google' } })).toBe('Google');
		expect(oauthProviderLabel(null)).toBe('un fournisseur externe');
	});

	it('détecte seulement les cookies de session Supabase', () => {
		expect(hasAuthSessionCookie([{ name: 'sb-kxjwnauxlysevrqeozfv-auth-token' }])).toBe(true);
		expect(hasAuthSessionCookie([{ name: 'sb-127-auth-token.0' }, { name: 'sb-127-auth-token.1' }])).toBe(true);
		expect(hasAuthSessionCookie([{ name: 'sb-127-auth-token-code-verifier' }])).toBe(false);
		expect(hasAuthSessionCookie([{ name: 'dofight_oauth_next' }, { name: 'dofight-theme' }])).toBe(false);
		expect(hasAuthSessionCookie([])).toBe(false);
	});
});
