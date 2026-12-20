import { beforeEach, describe, expect, it, vi } from 'vitest';
import { attachFightBadges, getAllDungeonBadges, getDungeonBadges, resetAllDungeonBadgesCache } from '../../src/lib/server/badges.js';

const badge = {
	fight_id: 'combat-1',
	duration_seconds: 240,
	turns: 8,
	group_size: 4,
	min_level: 200,
	max_level: 200,
	team: ['Pandawa'],
	created_at: '2026-01-01T00:00:00.000Z',
	author_id: 'auteur-1',
	author_name: 'Yatomi'
};

describe('badges côté serveur', () => {
	beforeEach(() => resetAllDungeonBadgesCache());

	it('lit les badges d’un donjon via la RPC et transmet l’identifiant', async () => {
		const rpc = vi.fn(async () => ({
			data: {
				general: { fastest: badge, fastest_solo: null, lowest_level_solo: null },
				classes: [
					{
						class_id: 'cra',
						class_name: 'Crâ',
						class_image: null,
						fastest: badge,
						lowest_level: null,
						fewest_turns: badge
					}
				]
			},
			error: null
		}));
		const result = await getDungeonBadges({ rpc } as never, 'grange-du-tournesol');
		expect(rpc).toHaveBeenCalledWith('get_dungeon_badges', { p_encounter_id: 'grange-du-tournesol' });
		expect(result.general.fastest?.fight_id).toBe('combat-1');
		expect(result.classes).toHaveLength(1);
		expect(result.classes[0].class_name).toBe('Crâ');
		expect(result.classes[0].fewest_turns?.fight_id).toBe('combat-1');
	});

	it('renvoie une structure vide sans Supabase et une erreur 503 en cas de panne ou de réponse invalide', async () => {
		expect(await getDungeonBadges(null, 'grange-du-tournesol')).toEqual({
			general: {
				fastest: null,
				fastest_solo: null,
				lowest_level_solo: null,
				fewest_turns_solo: null,
				fewest_turns_group: null
			},
			classes: []
		});
		const failing = { rpc: vi.fn(async () => ({ data: null, error: { message: 'boom' } })) };
		await expect(getDungeonBadges(failing as never, 'grange-du-tournesol')).rejects.toMatchObject({
			status: 503,
			body: { message: 'Les badges du donjon sont temporairement indisponibles.' }
		});
		const invalid = { rpc: vi.fn(async () => ({ data: { general: 'non' }, error: null })) };
		await expect(getDungeonBadges(invalid as never, 'grange-du-tournesol')).rejects.toMatchObject({ status: 503 });
	});

	it('lit tous les badges de donjon et les rattache aux combats', async () => {
		const record = {
			...badge,
			encounter_id: 'grange-du-tournesol',
			encounter_title: 'Grange du Tournesol Affamé',
			badge_type: 'class_fastest',
			class_id: 'cra',
			class_name: 'Crâ',
			class_image: null
		};
		const rpc = vi.fn(async () => ({ data: [record], error: null }));
		const records = await getAllDungeonBadges({ rpc } as never);
		expect(rpc).toHaveBeenCalledWith('get_all_dungeon_badges');
		expect(records).toHaveLength(1);
		const fights = attachFightBadges(
			[
				{ id: 'combat-1', title: 'Combat' },
				{ id: 'autre', title: 'Autre' }
			],
			records
		);
		expect(fights[0].badges).toEqual([
			{
				badge_type: 'class_fastest',
				class_name: 'Crâ',
				encounter_id: 'grange-du-tournesol',
				encounter_title: 'Grange du Tournesol Affamé'
			}
		]);
		expect(fights[1].badges).toEqual([]);
	});

	it('met en cache les badges globaux et déduplique les appels concurrents', async () => {
		const record = {
			...badge,
			encounter_id: 'grange-du-tournesol',
			encounter_title: 'Grange du Tournesol Affamé',
			badge_type: 'fastest',
			class_id: null,
			class_name: null,
			class_image: null
		};
		let release: (() => void) | undefined;
		const rpc = vi.fn(
			() =>
				new Promise((resolve) => {
					release = () => resolve({ data: [record], error: null });
				})
		);
		const client = { rpc } as never;
		const first = getAllDungeonBadges(client);
		const second = getAllDungeonBadges(client);
		expect(rpc).toHaveBeenCalledTimes(1);
		release?.();
		const [recordsA, recordsB] = await Promise.all([first, second]);
		expect(recordsA).toHaveLength(1);
		expect(recordsB).toHaveLength(1);
		const third = await getAllDungeonBadges(client);
		expect(third).toEqual(recordsA);
		expect(rpc).toHaveBeenCalledTimes(1);
	});

	it('ignore un résultat en vol après invalidation du cache', async () => {
		const staleRecord = {
			...badge,
			encounter_id: 'grange-du-tournesol',
			encounter_title: 'Grange du Tournesol Affamé',
			badge_type: 'fastest',
			class_id: null,
			class_name: null,
			class_image: null
		};
		let releaseOld: (() => void) | undefined;
		const rpc = vi
			.fn()
			.mockImplementationOnce(
				() =>
					new Promise((resolve) => {
						releaseOld = () => resolve({ data: [staleRecord], error: null });
					})
			)
			.mockImplementationOnce(async () => ({ data: [], error: null }));
		const client = { rpc } as never;
		const stale = getAllDungeonBadges(client);
		resetAllDungeonBadgesCache();
		expect(await getAllDungeonBadges(client)).toEqual([]);
		releaseOld?.();
		await expect(stale).resolves.toHaveLength(1);
		expect(await getAllDungeonBadges(client)).toEqual([]);
		expect(rpc).toHaveBeenCalledTimes(2);
	});

	it('ne met pas en cache une erreur et la signale en 503', async () => {
		const failing = { rpc: vi.fn(async () => ({ data: null, error: { message: 'boom' } })) };
		await expect(getAllDungeonBadges(failing as never)).rejects.toMatchObject({ status: 503 });
		const invalid = { rpc: vi.fn(async () => ({ data: { general: 'non' }, error: null })) };
		await expect(getAllDungeonBadges(invalid as never)).rejects.toMatchObject({ status: 503 });
		expect(await getAllDungeonBadges(null)).toEqual([]);
	});

	it('trie les badges généraux avant les badges par classe pour un même combat', async () => {
		const base = {
			...badge,
			encounter_id: 'grange-du-tournesol',
			encounter_title: 'Grange du Tournesol Affamé',
			class_id: null,
			class_name: null,
			class_image: null
		};
		const rpc = vi.fn(async () => ({
			data: [
				{ ...base, badge_type: 'class_fastest', class_id: 'cra', class_name: 'Crâ' },
				{ ...base, badge_type: 'fewest_turns_group' },
				{ ...base, badge_type: 'fastest' },
				{ ...base, badge_type: 'class_fewest_turns', class_id: 'cra', class_name: 'Crâ' }
			],
			error: null
		}));
		const records = await getAllDungeonBadges({ rpc } as never);
		const fights = attachFightBadges([{ id: 'combat-1', title: 'Combat' }], records);
		expect(fights[0].badges.map((item) => item.badge_type)).toEqual(['fewest_turns_group', 'fastest', 'class_fastest', 'class_fewest_turns']);
	});
});
