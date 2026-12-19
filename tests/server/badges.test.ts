import { describe, expect, it, vi } from 'vitest';
import { getDungeonBadges } from '../../src/lib/server/badges.js';

const badge = {
	fight_id: 'combat-1', duration_seconds: 240, turns: 8, group_size: 4, min_level: 200, max_level: 200,
	team: ['Pandawa'], created_at: '2026-01-01T00:00:00.000Z', author_id: 'auteur-1', author_name: 'Yatomi'
};

describe('badges côté serveur', () => {
	it('lit les badges d’un donjon via la RPC et transmet l’identifiant', async () => {
		const rpc = vi.fn(async () => ({
			data: {
				general: { fastest: badge, fastest_solo: null, lowest_level_solo: null },
				classes: [{ class_id: 'cra', class_name: 'Crâ', class_image: null, fastest: badge, lowest_level: null }]
			},
			error: null
		}));
		const result = await getDungeonBadges({ rpc } as never, 'grange-du-tournesol');
		expect(rpc).toHaveBeenCalledWith('get_dungeon_badges', { p_encounter_id: 'grange-du-tournesol' });
		expect(result.general.fastest?.fight_id).toBe('combat-1');
		expect(result.classes).toHaveLength(1);
		expect(result.classes[0].class_name).toBe('Crâ');
	});

	it('renvoie une structure vide sans Supabase, en erreur ou avec une réponse invalide', async () => {
		expect(await getDungeonBadges(null, 'grange-du-tournesol')).toEqual({
			general: { fastest: null, fastest_solo: null, lowest_level_solo: null }, classes: []
		});
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const failing = { rpc: vi.fn(async () => ({ data: null, error: { message: 'boom' } })) };
		expect(await getDungeonBadges(failing as never, 'grange-du-tournesol')).toEqual({
			general: { fastest: null, fastest_solo: null, lowest_level_solo: null }, classes: []
		});
		expect(warn).toHaveBeenCalled();
		const invalid = { rpc: vi.fn(async () => ({ data: { general: 'non' }, error: null })) };
		expect(await getDungeonBadges(invalid as never, 'grange-du-tournesol')).toEqual({
			general: { fastest: null, fastest_solo: null, lowest_level_solo: null }, classes: []
		});
		warn.mockRestore();
	});
});
