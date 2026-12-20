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
		const result = await submitGuideEntry(
			localsWith(null, null),
			'dungeon',
			'grange-du-tournesol',
			formRequest({
				kind: 'tip',
				title: 'Astuce',
				body: 'Un conseil assez long pour être accepté.'
			})
		);
		expect(result).toMatchObject({ status: 401 });
	});

	it('enregistre un conseil avec l’auteur connecté', async () => {
		const insert = vi.fn(async () => ({ error: null }));
		const supabase = { from: vi.fn(() => ({ insert })) };
		const result = await submitGuideEntry(
			localsWith(supabase),
			'dungeon',
			'grange-du-tournesol',
			formRequest({
				kind: 'tip',
				title: ' Astuce boss ',
				body: ' Garde ton soin pour la fin. ',
				url: ''
			})
		);
		expect(result).toEqual({ message: 'Conseil publié.' });
		expect(supabase.from).toHaveBeenCalledWith('guide_entries');
		expect(insert).toHaveBeenCalledWith(
			expect.objectContaining({
				target_type: 'dungeon',
				target_id: 'grange-du-tournesol',
				kind: 'tip',
				title: 'Astuce boss',
				body: 'Garde ton soin pour la fin.',
				url: null,
				author_id: 'user-1'
			})
		);
	});

	it('enregistre une ressource avec son URL et mappe les limites', async () => {
		const insert = vi.fn(async () => ({ error: null }));
		const supabase = { from: vi.fn(() => ({ insert })) };
		const result = await submitGuideEntry(
			localsWith(supabase),
			'achievement',
			'succes-koulosse',
			formRequest({
				kind: 'resource',
				title: 'Guide',
				body: '',
				url: 'https://exemple.test/guide'
			})
		);
		expect(result).toEqual({ message: 'Ressource partagée.' });
		expect(insert).toHaveBeenCalledWith(expect.objectContaining({ kind: 'resource', url: 'https://exemple.test/guide', author_id: 'user-1' }));

		const limited = { from: vi.fn(() => ({ insert: vi.fn(async () => ({ error: { message: 'RATE_TARGET' } })) })) };
		const limitedResult = await submitGuideEntry(
			localsWith(limited),
			'class',
			'cra',
			formRequest({
				kind: 'tip',
				title: 'Astuce',
				body: 'Un conseil assez long pour passer.'
			})
		);
		expect(limitedResult).toMatchObject({ status: 429 });
		if ('data' in limitedResult) expect(limitedResult.data.message).toContain('10');
		const daily = { from: vi.fn(() => ({ insert: vi.fn(async () => ({ error: { message: 'RATE_DAILY' } })) })) };
		const dailyResult = await submitGuideEntry(
			localsWith(daily),
			'class',
			'cra',
			formRequest({
				kind: 'tip',
				title: 'Astuce',
				body: 'Un conseil assez long pour passer.'
			})
		);
		expect(dailyResult).toMatchObject({ status: 429 });
		if ('data' in dailyResult) expect(dailyResult.data.message).toContain('20');
	});

	it('supprime une contribution uniquement sur sa page cible', async () => {
		const select = vi.fn(async () => ({ data: [{ id: '55555555-5555-4555-8555-555555555551' }], error: null }));
		const eqTargetId = vi.fn(() => ({ select }));
		const eqTargetType = vi.fn(() => ({ eq: eqTargetId }));
		const eqId = vi.fn(() => ({ eq: eqTargetType }));
		const del = vi.fn(() => ({ eq: eqId }));
		const supabase = { from: vi.fn(() => ({ delete: del })) };
		const result = await deleteGuideEntry(localsWith(supabase), 'dungeon', 'grange-du-tournesol', formRequest({ id: '55555555-5555-4555-8555-555555555551' }));
		expect(result).toEqual({ message: 'Contribution supprimée.' });
		expect(eqId).toHaveBeenCalledWith('id', '55555555-5555-4555-8555-555555555551');
		expect(eqTargetType).toHaveBeenCalledWith('target_type', 'dungeon');
		expect(eqTargetId).toHaveBeenCalledWith('target_id', 'grange-du-tournesol');

		const missingSelect = vi.fn(async () => ({ data: [], error: null }));
		const missing = {
			from: vi.fn(() => ({ delete: () => ({ eq: () => ({ eq: () => ({ eq: () => ({ select: missingSelect }) }) }) }) }))
		};
		expect(await deleteGuideEntry(localsWith(missing), 'class', 'cra', formRequest({ id: '55555555-5555-4555-8555-555555555551' }))).toMatchObject({ status: 404 });
	});

	it('lit les entrées avec le pseudo auteur et signale une panne en 503', async () => {
		const listSupabase = {
			from: vi.fn((table: string) => {
				if (table === 'guide_entries') {
					const query = {
						select: () => query,
						eq: () => query,
						order: () => query,
						range: async () => ({
							data: [
								{
									id: '55555555-5555-4555-8555-555555555551',
									target_type: 'dungeon',
									target_id: 'grange-du-tournesol',
									kind: 'tip',
									title: 'Astuce',
									body: 'Un conseil.',
									url: null,
									author_id: 'user-1',
									created_at: '2026-01-01T00:00:00.000Z'
								}
							],
							error: null
						})
					};
					return query;
				}
				return {
					select: () => ({ in: async () => ({ data: [{ id: 'user-1', display_name: 'Yatomi' }], error: null }) })
				};
			})
		};
		const entries = await listGuideEntries(listSupabase as never, 'dungeon', 'grange-du-tournesol');
		expect(entries).toEqual([expect.objectContaining({ title: 'Astuce', author_name: 'Yatomi', kind: 'tip' })]);

		const failingSupabase = {
			from: vi.fn(() => {
				const query = {
					select: () => query,
					eq: () => query,
					order: () => query,
					range: async () => ({ data: null, error: { message: 'boom' } })
				};
				return query;
			})
		};
		await expect(listGuideEntries(failingSupabase as never, 'dungeon', 'grange-du-tournesol')).rejects.toMatchObject({
			status: 503
		});
		expect(await listGuideEntries(null, 'dungeon', 'grange-du-tournesol')).toEqual([]);
	});
});
