import { describe, expect, it } from 'vitest';
import { isDiscordUser } from '../../src/lib/auth.js';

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
});
