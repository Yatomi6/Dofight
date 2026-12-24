import { describe, expect, it } from 'vitest';
import { badgeDescription, badgeGroupLabel, badgeKind, badgeLabel, badgesByFight, badgeTypeValues, dungeonBadgeRecordsSchema, dungeonBadgesSchema, emptyDungeonBadges, groupBadgesByDungeon, groupBadgesByHolder, hasDungeonBadges } from '../../src/lib/badges.js';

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
	author_name: 'Yatomi',
	author_avatar_url: 'https://lh3.googleusercontent.com/a/avatar.png',
	game_version: '3.8.4.9'
};

describe('badges de donjon', () => {
	it('valide la réponse de la RPC et applique les valeurs par défaut', () => {
		const badges = dungeonBadgesSchema.parse({
			general: { fastest: fight, fastest_solo: null, lowest_level_solo: null },
			classes: [
				{
					class_id: 'cra',
					class_name: 'Crâ',
					class_image: null,
					fastest: { ...fight, author_id: null, author_name: null },
					lowest_level: null,
					fewest_turns: { ...fight, turns: 7 }
				}
			]
		});
		expect(badges.general.fastest).toMatchObject({
			fight_id: 'combat-1',
			duration_seconds: 240,
			turns: 8,
			author_avatar_url: 'https://lh3.googleusercontent.com/a/avatar.png',
			game_version: '3.8.4.9'
		});
		expect(dungeonBadgesSchema.parse({ general: { fastest: { ...fight, author_avatar_url: undefined } } }).general.fastest?.author_avatar_url).toBeNull();
		expect(dungeonBadgesSchema.parse({ general: { fastest: { ...fight, game_version: undefined } } }).general.fastest?.game_version).toBeNull();
		expect(dungeonBadgesSchema.parse({ general: { fastest: { ...fight, game_version: null } } }).general.fastest?.game_version).toBeNull();
		expect(badges.general.fastest_solo).toBeNull();
		expect(badges.classes[0]).toMatchObject({
			class_id: 'cra',
			class_name: 'Crâ',
			lowest_level: null,
			fewest_turns: { turns: 7 }
		});
		const defaultClass = dungeonBadgesSchema.parse({ classes: [{ class_id: 'cra', class_name: 'Crâ' }] });
		expect(defaultClass.classes[0].fewest_turns).toBeNull();
		const minimal = dungeonBadgesSchema.parse({});
		expect(minimal.general.fastest).toBeNull();
		expect(minimal.classes).toEqual([]);
	});

	it('détecte la présence de badges et produit une structure vide neuve', () => {
		const empty = emptyDungeonBadges();
		expect(empty).toEqual({
			general: {
				fastest: null,
				fastest_solo: null,
				lowest_level_solo: null,
				fewest_turns_solo: null,
				fewest_turns_group: null
			},
			classes: []
		});
		expect(emptyDungeonBadges()).not.toBe(empty);
		expect(hasDungeonBadges(empty)).toBe(false);
		expect(
			hasDungeonBadges({
				...empty,
				general: {
					...empty.general,
					fastest_solo: dungeonBadgesSchema.parse({ general: { fastest_solo: fight } }).general.fastest_solo
				}
			})
		).toBe(true);
		expect(
			hasDungeonBadges({
				...empty,
				general: {
					...empty.general,
					fewest_turns_group: dungeonBadgesSchema.parse({ general: { fewest_turns_group: fight } }).general.fewest_turns_group
				}
			})
		).toBe(true);
		expect(
			hasDungeonBadges({
				...empty,
				classes: [
					{
						class_id: 'cra',
						class_name: 'Crâ',
						class_image: null,
						fastest: null,
						lowest_level: null,
						fewest_turns: null
					}
				]
			})
		).toBe(true);
	});

	it('formate la taille du groupe', () => {
		expect(badgeGroupLabel({ group_size: 1 })).toBe('Solo');
		expect(badgeGroupLabel({ group_size: 4 })).toBe('4 personnages');
	});

	it('valide les records globaux et produit des libellés lisibles', () => {
		const record = dungeonBadgeRecordsSchema.parse([
			{
				...fight,
				encounter_id: 'grange-du-tournesol',
				encounter_title: 'Grange du Tournesol Affamé',
				badge_type: 'class_fastest',
				class_id: 'cra',
				class_name: 'Crâ',
				class_image: null
			}
		])[0];
		expect(record.badge_type).toBe('class_fastest');
		expect(badgeLabel(record)).toBe('Plus rapide solo · Crâ');
		expect(badgeDescription(record)).toContain('Crâ');
		expect(badgeDescription(record)).toContain('en solo');
		expect(badgeDescription(record)).toContain('version 3.8.4.9');
		expect(badgeLabel({ badge_type: 'fastest', class_name: null })).toBe('Plus rapide');
		expect(badgeLabel({ badge_type: 'fastest_solo', class_name: null })).toBe('Plus rapide solo');
		expect(badgeLabel({ badge_type: 'lowest_level_solo', class_name: null })).toBe('Niveau le plus bas solo');
		expect(badgeLabel({ badge_type: 'fewest_turns_solo', class_name: null })).toBe('Moins de tours solo');
		expect(badgeLabel({ badge_type: 'fewest_turns_group', class_name: null })).toBe('Moins de tours en groupe');
		expect(badgeDescription({ badge_type: 'fewest_turns_group', class_name: null, encounter_title: 'Donjon' })).toContain('moins de tours en groupe');
		expect(badgeLabel({ badge_type: 'class_lowest_level', class_name: 'Iop' })).toBe('Niveau le plus bas solo · Iop');
		expect(badgeLabel({ badge_type: 'class_fewest_turns', class_name: 'Crâ' })).toBe('Moins de tours solo · Crâ');
		expect(badgeLabel({ badge_type: 'class_fewest_turns', class_name: null })).toBe('Moins de tours solo par classe');
		expect(badgeDescription({ badge_type: 'class_fewest_turns', class_name: 'Crâ', encounter_title: 'Donjon' })).toContain('moins de tours en solo avec Crâ');
		const turnsRecord = dungeonBadgeRecordsSchema.parse([
			{
				...fight,
				encounter_id: 'grange-du-tournesol',
				encounter_title: 'Grange du Tournesol Affamé',
				badge_type: 'class_fewest_turns',
				class_id: 'cra',
				class_name: 'Crâ',
				class_image: null
			}
		])[0];
		expect(turnsRecord.badge_type).toBe('class_fewest_turns');
	});

	it('distingue les badges généraux des badges par classe', () => {
		expect(badgeTypeValues.map(badgeKind)).toEqual(['general', 'general', 'general', 'general', 'general', 'class', 'class', 'class']);
	});

	it('indexe les badges par combat, trie les généraux avant les classes et classe les détenteurs', () => {
		const base = {
			...fight,
			encounter_id: 'grange-du-tournesol',
			encounter_title: 'Grange du Tournesol Affamé',
			class_id: null,
			class_name: null,
			class_image: null
		};
		const records = dungeonBadgeRecordsSchema.parse([
			{ ...base, badge_type: 'class_fastest', class_name: 'Crâ' },
			{ ...base, badge_type: 'fastest' },
			{ ...base, fight_id: 'combat-2', author_id: 'auteur-2', author_name: 'Soliste', badge_type: 'fastest_solo' }
		]);
		const fightBadges = badgesByFight(records);
		expect(fightBadges.get('combat-1')?.map((badge) => badge.badge_type)).toEqual(['fastest', 'class_fastest']);
		expect(fightBadges.get('combat-2')?.[0].badge_type).toBe('fastest_solo');
		expect(groupBadgesByDungeon(records)[0].badges.map((badge) => badge.badge_type)).toEqual(['fastest', 'fastest_solo', 'class_fastest']);
		const holders = groupBadgesByHolder(records);
		expect(holders[0]).toMatchObject({
			author_id: 'auteur-1',
			author_avatar_url: 'https://lh3.googleusercontent.com/a/avatar.png',
			count: 2
		});
		expect(holders[0].badges.map((badge) => badge.badge_type)).toEqual(['fastest', 'class_fastest']);
		expect(holders[1]).toMatchObject({ author_id: 'auteur-2', count: 1 });
	});
});
