import { describe, expect, it } from 'vitest';
import { badgeGroupLabel, dungeonBadgesSchema, emptyDungeonBadges, hasDungeonBadges } from '../../src/lib/badges.js';

const fight = {
	fight_id: 'combat-1',
	duration_seconds: '240',
	turns: 8,
	group_size: 4,
	min_level: 200,
	max_level: 200,
	team: ['Pandawa', 'Crâ'],
	created_at: '2026-01-01T00:00:00.000Z',
	author_id: 'auteur-1',
	author_name: 'Yatomi'
};

describe('badges de donjon', () => {
	it('valide la réponse de la RPC et applique les valeurs par défaut', () => {
		const badges = dungeonBadgesSchema.parse({
			general: { fastest: fight, fastest_solo: null, lowest_level_solo: null },
			classes: [{
				class_id: 'cra', class_name: 'Crâ', class_image: null,
				fastest: { ...fight, author_id: null, author_name: null },
				lowest_level: null
			}]
		});
		expect(badges.general.fastest).toMatchObject({ fight_id: 'combat-1', duration_seconds: 240, turns: 8 });
		expect(badges.general.fastest_solo).toBeNull();
		expect(badges.classes[0]).toMatchObject({ class_id: 'cra', class_name: 'Crâ', lowest_level: null });
		const minimal = dungeonBadgesSchema.parse({});
		expect(minimal.general.fastest).toBeNull();
		expect(minimal.classes).toEqual([]);
	});

	it('détecte la présence de badges et produit une structure vide neuve', () => {
		const empty = emptyDungeonBadges();
		expect(empty).toEqual({ general: { fastest: null, fastest_solo: null, lowest_level_solo: null }, classes: [] });
		expect(emptyDungeonBadges()).not.toBe(empty);
		expect(hasDungeonBadges(empty)).toBe(false);
		expect(hasDungeonBadges({ ...empty, general: { ...empty.general, fastest_solo: dungeonBadgesSchema.parse({ general: { fastest_solo: fight } }).general.fastest_solo } })).toBe(true);
		expect(hasDungeonBadges({ ...empty, classes: [{ class_id: 'cra', class_name: 'Crâ', class_image: null, fastest: null, lowest_level: null }] })).toBe(true);
	});

	it('formate la taille du groupe', () => {
		expect(badgeGroupLabel({ group_size: 1 })).toBe('Solo');
		expect(badgeGroupLabel({ group_size: 4 })).toBe('4 personnages');
	});
});
