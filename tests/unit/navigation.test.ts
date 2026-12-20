import { describe, expect, it } from 'vitest';
import { loginHref, safeNextPath } from '../../src/lib/navigation.js';

describe('navigation et retour après connexion', () => {
	it('conserve un chemin interne avec sa requête', () => {
		expect(loginHref('/combats/abc', '?vue=detail')).toBe('/connexion?next=' + encodeURIComponent('/combats/abc?vue=detail'));
		expect(loginHref('/publier')).toBe('/connexion?next=%2Fpublier');
	});

	it('évite une boucle vers la page de connexion', () => {
		expect(loginHref('/connexion')).toBe('/connexion');
		expect(loginHref('/connexion', '?next=/compte')).toBe('/connexion');
		expect(safeNextPath('/connexion')).toBe('/compte');
		expect(safeNextPath('/connexion?next=/combats')).toBe('/compte');
	});

	it('refuse les cibles externes ou dangereuses', () => {
		expect(safeNextPath('https://exemple.test')).toBe('/compte');
		expect(safeNextPath('//exemple.test')).toBe('/compte');
		expect(safeNextPath('/\\exemple.test')).toBe('/compte');
		expect(safeNextPath('/combats\nSet-Cookie: x=1')).toBe('/compte');
		expect(safeNextPath('/combats?q=grange')).toBe('/combats?q=grange');
		expect(safeNextPath(null, '/combats')).toBe('/combats');
	});
});
