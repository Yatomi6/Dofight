import { describe, expect, it } from 'vitest';
import { classCharacterImage, dofindexMapImage } from '../../src/lib/gameImages.js';

describe('visuels du jeu Dofus', () => {
	it('déduit le corps complet d’une classe depuis son icône Dofindex', () => {
		expect(classCharacterImage('https://api.dofindex.com/images/classes/2x/Head_80.png')).toBe('https://api.dofindex.com/images/characters/2x/Body_81.png');
		expect(classCharacterImage('https://api.dofindex.com/images/classes/2x/Head_210.png', 0)).toBe('https://api.dofindex.com/images/characters/2x/Body_210.png');
		expect(classCharacterImage('https://api.dofindex.com/images/classes/2x/Head_10.png')).toBe('https://api.dofindex.com/images/characters/2x/Body_11.png');
	});

	it('refuse les images non Dofindex ou invalides', () => {
		expect(classCharacterImage(null)).toBeNull();
		expect(classCharacterImage('')).toBeNull();
		expect(classCharacterImage('http://127.0.0.1:54321/storage/v1/object/public/fight-screenshots/class.png')).toBeNull();
		expect(classCharacterImage('https://exemple.test/images/classes/2x/Head_80.png')).toBeNull();
		expect(classCharacterImage('https://api.dofindex.com/images/classes/2x/Head_85.png')).toBeNull();
		expect(classCharacterImage('https://api.dofindex.com/images/classes/2x/Head_5.png')).toBeNull();
	});

	it('construit les URLs de cartes de donjon', () => {
		expect(dofindexMapImage(190448640)).toBe('https://api.dofindex.com/render/map/190448640-640.webp');
		expect(dofindexMapImage(null)).toBeNull();
		expect(dofindexMapImage(0)).toBeNull();
		expect(dofindexMapImage(12.5)).toBeNull();
	});
});
