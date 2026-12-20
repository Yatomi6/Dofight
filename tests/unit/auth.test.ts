import { describe, expect, it } from 'vitest';
import { hasAuthSessionCookie, isDiscordUser } from '../../src/lib/auth.js';

describe('session Discord uniquement', () => {
	it('accepte un compte Discord', () => {
		expect(isDiscordUser({ app_metadata: { provider: 'discord', providers: ['discord'] } })).toBe(true);
		expect(isDiscordUser({ app_metadata: { providers: ['discord'] } })).toBe(true);
	});

	it('refuse les comptes e-mail, les fournisseurs mélangés et les sessions sans fournisseur', () => {
		expect(isDiscordUser({ app_metadata: { provider: 'email', providers: ['email'] } })).toBe(false);
		expect(isDiscordUser({ app_metadata: { provider: 'email', providers: ['email', 'discord'] } })).toBe(false);
		expect(isDiscordUser({ app_metadata: { provider: 'google', providers: ['google'] } })).toBe(false);
		expect(isDiscordUser({ app_metadata: {} })).toBe(false);
		expect(isDiscordUser(null)).toBe(false);
	});

	it('détecte seulement les cookies de session Supabase', () => {
		expect(hasAuthSessionCookie([{ name: 'sb-kxjwnauxlysevrqeozfv-auth-token' }])).toBe(true);
		expect(hasAuthSessionCookie([{ name: 'sb-127-auth-token.0' }, { name: 'sb-127-auth-token.1' }])).toBe(true);
		expect(hasAuthSessionCookie([{ name: 'sb-127-auth-token-code-verifier' }])).toBe(false);
		expect(hasAuthSessionCookie([{ name: 'dofight_oauth_next' }, { name: 'dofight-theme' }])).toBe(false);
		expect(hasAuthSessionCookie([])).toBe(false);
	});
});
