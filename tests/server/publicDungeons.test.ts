import { describe, expect, it, vi } from 'vitest';
import { DUNGEONS_PAGE_SIZE, listPublicDungeons } from '../../src/lib/server/catalogue.js';

function fakeSupabase(handlers: { search: (args: Record<string, unknown>) => unknown; count?: (args: Record<string, unknown>) => unknown }) {
	const rpc = vi.fn(async (name: string, args: Record<string, unknown>) => {
		if (name === 'search_dungeons') return handlers.search(args);
		if (name === 'count_dungeons' && handlers.count) return handlers.count(args);
		return { data: null, error: { message: 'RPC inconnue' } };
	});
	return { supabase: { rpc } as never, rpc };
}

const dungeonRow = { id: 'grange-du-tournesol', title: 'Grange du Tournesol Affamé', level: 40, bosses: [] };

describe('catalogue public — liste paginée des donjons', () => {
	it('nettoie la recherche et pagine les donjons', async () => {
		const { supabase, rpc } = fakeSupabase({
			search: () => ({ data: [{ ...dungeonRow, total_count: 30 }], error: null })
		});
		const result = await listPublicDungeons(supabase, '  grange % _  ', 1);
		expect(result).toMatchObject({
			dungeons: [dungeonRow],
			total: 30,
			page: 1,
			pageSize: DUNGEONS_PAGE_SIZE,
			totalPages: 2
		});
		expect(rpc).toHaveBeenCalledWith('search_dungeons', {
			p_query: 'grange',
			p_limit: DUNGEONS_PAGE_SIZE,
			p_offset: 0
		});
	});

	it('ramène une page hors limites sur la dernière page disponible', async () => {
		const calls: number[] = [];
		const { supabase, rpc } = fakeSupabase({
			search: (args) => {
				const offset = Number(args.p_offset);
				calls.push(offset);
				if (offset === (99 - 1) * DUNGEONS_PAGE_SIZE) return { data: [], error: null };
				return { data: [{ ...dungeonRow, total_count: 30 }], error: null };
			},
			count: () => ({ data: 30, error: null })
		});
		const result = await listPublicDungeons(supabase, '', 99);
		expect(result.page).toBe(2);
		expect(result.total).toBe(30);
		expect(result.dungeons).toHaveLength(1);
		expect(calls).toEqual([(99 - 1) * DUNGEONS_PAGE_SIZE, DUNGEONS_PAGE_SIZE]);
		expect(rpc).toHaveBeenCalledWith('count_dungeons', { p_query: '' });
	});

	it('reste disponible sans Supabase et signale une panne RPC en 503', async () => {
		expect(await listPublicDungeons(null, '', 1)).toEqual({ dungeons: [], total: 0, page: 1, pageSize: DUNGEONS_PAGE_SIZE, totalPages: 1 });
		const { supabase } = fakeSupabase({ search: () => ({ data: null, error: { message: 'boom' } }) });
		await expect(listPublicDungeons(supabase, 'grange', 1)).rejects.toMatchObject({ status: 503 });
	});
});
