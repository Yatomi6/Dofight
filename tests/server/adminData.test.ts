import { describe, expect, it, vi } from 'vitest';
import { countOpenReportsByFight } from '../../src/lib/server/adminData.js';

function fakeSupabase(pages: { data?: unknown; error: unknown }[]) {
	let call = 0;
	const range = vi.fn(async () => pages[Math.min(call++, pages.length - 1)]);
	const order = vi.fn(() => ({ range }));
	const eq = vi.fn(() => ({ order }));
	const select = vi.fn(() => ({ eq }));
	const from = vi.fn(() => ({ select }));
	return { supabase: { from } as never, from, select, eq, order, range };
}

describe('administration — compteur de signalements ouverts', () => {
	it('parcourt toutes les pages de signalements ouverts et compte par combat', async () => {
		const firstPage = Array.from({ length: 1000 }, (_, index) => ({
			fight_id: index % 2 === 0 ? 'combat-a' : 'combat-b'
		}));
		const secondPage = [{ fight_id: 'combat-a' }, { fight_id: 'combat-a' }];
		const { supabase, from, select, eq, order, range } = fakeSupabase([
			{ data: firstPage, error: null },
			{ data: secondPage, error: null }
		]);
		const counts = await countOpenReportsByFight(supabase);
		expect(from).toHaveBeenCalledWith('fight_reports');
		expect(select).toHaveBeenCalledWith('fight_id');
		expect(eq).toHaveBeenCalledWith('status', 'open');
		expect(order).toHaveBeenCalledWith('id', { ascending: true });
		expect(range).toHaveBeenNthCalledWith(1, 0, 999);
		expect(range).toHaveBeenNthCalledWith(2, 1000, 1999);
		expect(counts.get('combat-a')).toBe(502);
		expect(counts.get('combat-b')).toBe(500);
	});

	it('signale une erreur 503 si la lecture échoue ou renvoie des lignes invalides', async () => {
		const failing = fakeSupabase([{ data: null, error: { message: 'boom' } }]);
		await expect(countOpenReportsByFight(failing.supabase)).rejects.toMatchObject({ status: 503 });
		const invalid = fakeSupabase([{ data: [{ fight_id: 42 }], error: null }]);
		await expect(countOpenReportsByFight(invalid.supabase)).rejects.toMatchObject({ status: 503 });
	});
});
