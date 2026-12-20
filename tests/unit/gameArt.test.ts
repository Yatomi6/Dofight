import { describe, expect, it } from 'vitest';
import manifest from '../../src/lib/server/dofindex-dungeons.json';
import { firstBossImagesByDungeon, getDungeonArt, getDungeonMapUrl } from '../../src/lib/server/gameArt.js';

describe('visuels des donjons Dofindex', () => {
	it('retourne la carte, la clé et les monstres d’un donjon connu', () => {
		const art = getDungeonArt('dofindex-dungeon-8');
		expect(art.mapUrl).toBe('https://api.dofindex.com/render/map/190448640-640.webp');
		expect(art.key).toEqual({ name: 'Clef des Champs', image: 'https://api.dofindex.com/images/items/2x/84013.png' });
		expect(art.monsters).toEqual(
			expect.arrayContaining([
				{ name: 'Tournesol Affamé', image: 'https://api.dofindex.com/images/monsters/2x/445.png' },
				{ name: 'Tournesol Sauvage', image: 'https://api.dofindex.com/images/monsters/2x/14.png' }
			])
		);
		expect(new Set(art.monsters.map((monster) => monster.name)).size).toBe(art.monsters.length);
	});

	it('le manifeste ne référence que des images Dofindex et couvre les donjons connus', () => {
		const entries = Object.values(manifest) as { mapId: number | null; key: { image: string | null } | null; monsters: { image: string | null }[] }[];
		expect(entries.length).toBeGreaterThanOrEqual(140);
		for (const entry of entries) {
			if (entry.mapId !== null) expect(entry.mapId).toBeGreaterThan(0);
			if (entry.key?.image) expect(entry.key.image).toMatch(/^https:\/\/api\.dofindex\.com\/images\//);
			for (const monster of entry.monsters) {
				if (monster.image) expect(monster.image).toMatch(/^https:\/\/api\.dofindex\.com\/images\//);
			}
		}
	});

	it('associe le premier boss illustré à chaque donjon', () => {
		expect(
			firstBossImagesByDungeon([
				{ id: 'a', bosses: [{ image: null }, { image: 'https://api.dofindex.com/images/monsters/2x/74.png' }] },
				{ id: 'b', bosses: [{ image: null }] },
				{ id: 'c', bosses: [{ image: 'https://api.dofindex.com/images/monsters/2x/445.png' }] }
			])
		).toEqual({
			a: 'https://api.dofindex.com/images/monsters/2x/74.png',
			c: 'https://api.dofindex.com/images/monsters/2x/445.png'
		});
	});

	it('retourne une structure vide pour un donjon inconnu', () => {
		expect(getDungeonMapUrl('grange-du-tournesol')).toBeNull();
		expect(getDungeonArt('grange-du-tournesol')).toEqual({ mapUrl: null, key: null, monsters: [] });
	});
});
