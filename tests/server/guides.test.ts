import { describe, expect, it, vi } from 'vitest';
import { submitGuideEntry, deleteGuideEntry, listGuideEntries } from '../../src/lib/server/guides.js';

function formRequest(values: Record<string, string>) {
	const form = new FormData();
	for (const [key, value] of Object.entries(values)) form.append(key, value);
	return { formData: async () => form } as unknown as Request;
}

function localsWith(supabase: unknown, user: { id: string } | null = { id: 'user-1' }) {
	return { supabase, getUser: async () => user } as never;
}

describe('contributions guides', () => {
	it('refuse un visiteur non connecté', async () => {
		const result = await submitGuideEntry(localsWith(null, null), 'dungeon', 'grange-du-tournesol', formRequest({
			kind: 'tip', title: 'Astuce', body: 'Un conseil assez long pour être accepté.'
		}));
		expect(result).toMatchObject({ status: 401 });
	});

	it('enregistre un conseil avec l’auteur connecté', async () => {
		const insert = vi.fn(async () => ({ error: null }));
		const supabase = { from: vi.fn(() => ({ insert })) };
		const result = await submitGuideEntry(localsWith(supabase), 'dungeon', 'grange-du-tournesol', formRequest({
			kind: 'tip', title: ' Astuce boss ', body: ' Garde ton soin pour la fin. ', url: ''
		}));
		expect(result).toEqual({ message: 'Conseil publié.' });
		expect(supabase.from).toHaveBeenCalledWith('guide_entries');
		expect(insert).toHaveBeenCalledWith(expect.objectContaining({
			target_type: 'dungeon', target_id: 'grange-du-tournesol', kind: 'tip',
			title: 'Astuce boss', body: 'Garde ton soin pour la fin.', url: null, author_id: 'user-1'
		}));
	});

	it('enregistre une ressource avec son URL et mappe les limites', async () => {
		const insert = vi.fn(async () => ({ error: null }));
		const supabase = { from: vi.fn(() => ({ insert })) };
		const result = await submitGuideEntry(localsWith(supabase), 'achievement', 'succes-koulosse', formRequest({
			kind: 'resource', title: 'Guide', body: '', url: 'https://exemple.test/guide'
		}));
		expect(result).toEqual({ message: 'Ressource partagée.' });
		expect(insert).toHaveBeenCalledWith(expect.objectContaining({ kind: 'resource', url: 'https://exemple.test/guide', author_id: 'user-1' }));

		const limited = { from: vi.fn(() => ({ insert: vi.fn(async () => ({ error: { message: 'RATE_TARGET' } })) })) };
		expect(await submitGuideEntry(localsWith(limited), 'class', 'cra', formRequest({
			kind: 'tip', title: 'Astuce', body: 'Un conseil assez long pour passer.'
		}))).toMatchObject({ status: 429 });
	});

	it('supprime une contribution et lit les entrées avec le pseudo auteur', async () => {
		const eq = vi.fn(async () => ({ error: null }));
		const del = vi.fn(() => ({ eq }));
		const supabase = { from: vi.fn(() => ({ delete: del })) };
		const result = await deleteGuideEntry(localsWith(supabase), formRequest({ id: '55555555-5555-4555-8555-555555555551' }));
		expect(result).toEqual({ message: 'Contribution supprimée.' });
		expect(del).toHaveBeenCalled();
		expect(eq).toHaveBeenCalledWith('id', '55555555-5555-4555-8555-555555555551');

		const listSupabase = {
			from: vi.fn((table: string) => {
				if (table === 'guide_entries') {
					const query = {
						select: () => query,
						eq: () => query,
						order: () => query,
						limit: async () => ({
							data: [{
								id: '55555555-5555-4555-8555-555555555551', target_type: 'dungeon', target_id: 'grange-du-tournesol',
								kind: 'tip', title: 'Astuce', body: 'Un conseil.', url: null, author_id: 'user-1', created_at: '2026-01-01T00:00:00.000Z'
							}],
							error: null
						})
					};
					return query;
				}
				return {
					select: () => ({ in: async () => ({ data: [{ id: 'user-1', display_name: 'Yatomi' }] }) })
				};
			})
		};
		const entries = await listGuideEntries(listSupabase as never, 'dungeon', 'grange-du-tournesol');
		expect(entries).toEqual([expect.objectContaining({ title: 'Astuce', author_name: 'Yatomi', kind: 'tip' })]);
	});
});
