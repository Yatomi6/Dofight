import { describe, expect, it } from 'vitest';
import { CATALOGUE_IMAGE_ERROR, catalogueImageSchema, isAllowedCatalogueImageUrl } from '../../src/lib/catalogueImages.js';

describe('images du catalogue administrable', () => {
	it('accepte les hôtes autorisés par la CSP en HTTPS', () => {
		expect(isAllowedCatalogueImageUrl('')).toBe(true);
		expect(isAllowedCatalogueImageUrl('https://api.dofindex.com/images/boss.png')).toBe(true);
		expect(isAllowedCatalogueImageUrl('https://cdn.discordapp.com/avatars/1/2.png')).toBe(true);
		expect(isAllowedCatalogueImageUrl('https://kxjwnauxlysevrqeozfv.supabase.co/storage/v1/object/public/a.png')).toBe(true);
	});

	it('refuse les autres hôtes, le HTTP et les URL invalides', () => {
		expect(isAllowedCatalogueImageUrl('https://exemple.test/image.png')).toBe(false);
		expect(isAllowedCatalogueImageUrl('http://api.dofindex.com/images/boss.png')).toBe(false);
		expect(isAllowedCatalogueImageUrl('https://supabase.co/image.png')).toBe(false);
		expect(isAllowedCatalogueImageUrl('https://api.dofindex.com.evil.test/image.png')).toBe(false);
		expect(isAllowedCatalogueImageUrl('javascript:alert(1)')).toBe(false);
		expect(isAllowedCatalogueImageUrl('pas une url')).toBe(false);
	});

	it('valide le schéma avec un message explicite', () => {
		expect(catalogueImageSchema.safeParse('').success).toBe(true);
		expect(catalogueImageSchema.safeParse('https://api.dofindex.com/a.png').success).toBe(true);
		const rejected = catalogueImageSchema.safeParse('https://exemple.test/a.png');
		expect(rejected.success).toBe(false);
		if (!rejected.success) expect(rejected.error.issues[0]?.message).toBe(CATALOGUE_IMAGE_ERROR);
	});
});
