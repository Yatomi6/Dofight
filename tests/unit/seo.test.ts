import { describe, expect, it } from 'vitest';
import { DEFAULT_SITE_URL, normalizeSiteUrl } from '../../src/lib/seo.js';

describe('URL publique du site', () => {
	it('normalise une URL http(s) sans slash final', () => {
		expect(normalizeSiteUrl('https://exemple.fr/')).toBe('https://exemple.fr');
		expect(normalizeSiteUrl(' https://exemple.fr/dofight/ ')).toBe('https://exemple.fr/dofight');
		expect(normalizeSiteUrl('http://localhost:5173')).toBe('http://localhost:5173');
	});

	it('retombe sur le domaine de production si la valeur est vide ou invalide', () => {
		expect(normalizeSiteUrl('')).toBe(DEFAULT_SITE_URL);
		expect(normalizeSiteUrl(undefined)).toBe(DEFAULT_SITE_URL);
		expect(normalizeSiteUrl('javascript:alert(1)')).toBe(DEFAULT_SITE_URL);
		expect(normalizeSiteUrl('pas une url')).toBe(DEFAULT_SITE_URL);
	});
});
