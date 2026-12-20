import { describe, expect, it, vi } from 'vitest';
import { createSavedFilter, deleteSavedFilter, listSavedFilters } from '../../src/lib/server/savedFilters.js';

describe('filtres enregistrés côté serveur', () => {
	it('refuse un filtre vide, un nom invalide ou un visiteur sans Supabase', async () => {
		expect(await createSavedFilter(null, 'user-1', 'Mon filtre', 'tours_max=10')).toMatchObject({
			ok: false,
			status: 503
		});
		const supabase = { from: vi.fn() };
		expect(await createSavedFilter(supabase as never, 'user-1', '   ', 'tours_max=10')).toMatchObject({
			ok: false,
			status: 400
		});
		expect(await createSavedFilter(supabase as never, 'user-1', 'Mon filtre', '')).toMatchObject({
			ok: false,
			status: 400
		});
		expect(await createSavedFilter(supabase as never, 'user-1', 'Mon filtre', 'page=4')).toMatchObject({
			ok: false,
			status: 400
		});
	});

	it('enregistre le filtre canonique avec un résumé', async () => {
		const insert = vi.fn(async () => ({ error: null }));
		const supabase = { from: vi.fn(() => ({ insert })) };
		const result = await createSavedFilter(supabase as never, 'user-1', '  Crâ rapide ', 'member=Cr%C3%A2&tours_max=10&tri=niveau-min-desc&page=5');
		expect(result).toEqual({ ok: true, message: 'Filtre enregistré.' });
		expect(insert).toHaveBeenCalledWith({
			user_id: 'user-1',
			name: 'Crâ rapide',
			query: 'member=Cr%C3%A2&tours_max=10&tri=niveau-min-desc',
			summary: expect.stringContaining('Classes : Crâ')
		});
	});

	it('mappe les doublons, la limite et les erreurs serveur', async () => {
		const duplicate = {
			from: vi.fn(() => ({ insert: vi.fn(async () => ({ error: { code: '23505', message: 'duplicate key' } })) }))
		};
		expect(await createSavedFilter(duplicate as never, 'user-1', 'Crâ', 'tours_max=10')).toMatchObject({
			ok: false,
			status: 409
		});
		const limited = { from: vi.fn(() => ({ insert: vi.fn(async () => ({ error: { message: 'LIMIT_REACHED' } })) })) };
		expect(await createSavedFilter(limited as never, 'user-1', 'Crâ', 'tours_max=10')).toMatchObject({
			ok: false,
			status: 409
		});
		const failure = { from: vi.fn(() => ({ insert: vi.fn(async () => ({ error: { message: 'boom' } })) })) };
		expect(await createSavedFilter(failure as never, 'user-1', 'Crâ', 'tours_max=10')).toMatchObject({
			ok: false,
			status: 503
		});
	});

	it('valide la version du jeu contre celles de la bibliothèque', async () => {
		const rpc = vi.fn(async () => ({ data: ['3.8.4.9', '3.8.3.6'], error: null }));
		const insert = vi.fn(async () => ({ error: null }));
		const supabase = { from: vi.fn(() => ({ insert })), rpc };
		expect(await createSavedFilter(supabase as never, 'user-1', 'Version inconnue', 'version=3.8.2.1')).toMatchObject({
			ok: false,
			status: 400,
			message: expect.stringContaining('version du jeu')
		});
		expect(insert).not.toHaveBeenCalled();
		expect(rpc).toHaveBeenCalledWith('get_library_game_versions');
		expect(await createSavedFilter(supabase as never, 'user-1', 'Version 3.8.3.6', 'version=3.8.3.6&tours_max=10')).toEqual({ ok: true, message: 'Filtre enregistré.' });
		expect(insert).toHaveBeenCalledWith(
			expect.objectContaining({
				query: 'version=3.8.3.6&tours_max=10',
				summary: expect.stringContaining('Version du jeu : 3.8.3.6')
			})
		);
		const down = { from: vi.fn(), rpc: vi.fn(async () => ({ data: null, error: { message: 'boom' } })) };
		expect(await createSavedFilter(down as never, 'user-1', 'Version 3.8.4.9', 'version=3.8.4.9')).toMatchObject({
			ok: false,
			status: 503
		});
	});

	it('supprime uniquement son propre filtre et lit la liste', async () => {
		const idEq = vi.fn(async () => ({ error: null }));
		const userEq = vi.fn(() => ({ eq: idEq }));
		const del = vi.fn(() => ({ eq: userEq }));
		const supabase = { from: vi.fn(() => ({ delete: del })) };
		expect(await deleteSavedFilter(supabase as never, 'user-1', '55555555-5555-4555-8555-555555555551')).toEqual({
			ok: true,
			message: 'Filtre supprimé.'
		});
		expect(userEq).toHaveBeenCalledWith('user_id', 'user-1');
		expect(idEq).toHaveBeenCalledWith('id', '55555555-5555-4555-8555-555555555551');
		expect(await deleteSavedFilter(supabase as never, 'user-1', 'pas-uuid')).toMatchObject({ ok: false, status: 400 });

		const query = {
			select: () => query,
			eq: () => query,
			order: () => query,
			limit: async () => ({
				data: [
					{
						id: 'id-1',
						name: 'Crâ rapide',
						query: 'member=Cr%C3%A2',
						summary: 'Classes : Crâ',
						created_at: '2026-01-01T00:00:00.000Z'
					}
				],
				error: null
			})
		};
		const list = await listSavedFilters({ from: vi.fn(() => query) } as never, 'user-1');
		expect(list).toEqual({ filters: [expect.objectContaining({ name: 'Crâ rapide' })], unavailable: false });
		const brokenQuery = {
			select: () => brokenQuery,
			eq: () => brokenQuery,
			order: () => brokenQuery,
			limit: async () => ({ data: null, error: { message: 'boom' } })
		};
		const broken = await listSavedFilters({ from: vi.fn(() => brokenQuery) } as never, 'user-1');
		expect(broken).toEqual({ filters: [], unavailable: true });
	});
});
