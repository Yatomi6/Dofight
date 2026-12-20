import { describe, expect, it, vi } from 'vitest';
import { buildAccountExport } from '../../src/lib/server/accountExport.js';

type Fixture = Record<string, Record<string, unknown>[]>;

function fakeSupabase(data: Fixture, failTables: string[] = []) {
	const rangeCalls: { table: string; from: number; to: number }[] = [];
	const from = vi.fn((table: string) => {
		const filters: { column: string; values?: unknown[]; value?: unknown }[] = [];
		const source = data[table] ?? [];
		const applyFilters = () => source.filter((row) => filters.every((filter) => (filter.values ? filter.values.includes(row[filter.column]) : row[filter.column] === filter.value)));
		const builder = {
			select: vi.fn(() => builder),
			eq: vi.fn((column: string, value: unknown) => {
				filters.push({ column, value });
				return builder;
			}),
			in: vi.fn((column: string, values: unknown[]) => {
				filters.push({ column, values });
				return builder;
			}),
			order: vi.fn(() => builder),
			range: vi.fn(async (start: number, end: number) => {
				rangeCalls.push({ table, from: start, to: end });
				if (failTables.includes(table)) return { data: null, error: { message: 'boom' } };
				return { data: applyFilters().slice(start, end + 1), error: null };
			}),
			maybeSingle: vi.fn(async () => {
				if (failTables.includes(table)) return { data: null, error: { message: 'boom' } };
				return { data: applyFilters()[0] ?? null, error: null };
			})
		};
		return builder;
	});
	return { supabase: { from } as never, from, rangeCalls };
}

function fixture(): Fixture {
	const fightId = '11111111-1111-4111-8111-111111111111';
	return {
		profiles: [
			{
				id: 'user-1',
				display_name: 'Yatomi',
				avatar_url: 'https://cdn.discordapp.com/avatars/1/2.png',
				bio: 'Bio',
				links: [],
				created_at: '2026-01-01T00:00:00.000Z'
			}
		],
		fights: [
			{
				id: fightId,
				author_id: 'user-1',
				encounter_id: 'grange-du-tournesol',
				turns: 8,
				duration_seconds: 300,
				video_url: 'https://exemple.test/v',
				description: 'Combat',
				game_version: '3.8.4.9',
				published: true,
				created_at: '2026-01-01T00:00:00.000Z'
			}
		],
		fight_participants: [{ fight_id: fightId, position: 1, class_id: 'iop', level: 200, stuff: null }],
		fight_achievements: [{ fight_id: fightId, achievement_id: 'succes-tournesol' }],
		fight_screenshots: [{ fight_id: fightId, storage_path: 'user/fight/a.png', kind: 'fin_combat', caption: 'Fin', position: 0, created_at: '2026-01-01T00:00:00.000Z' }],
		fight_reports: [],
		fight_favorites: [{ user_id: 'user-1', fight_id: fightId, created_at: '2026-01-02T00:00:00.000Z' }],
		fight_timestamps: [
			{
				id: '55555555-5555-4555-8555-555555555551',
				author_id: 'user-1',
				fight_id: fightId,
				title: 'Tours',
				label: 'Tour 1',
				seconds: 45,
				status: 'approved',
				approved_at: '2026-01-01T00:00:00.000Z',
				approved_by: 'user-2',
				created_at: '2026-01-01T00:00:00.000Z'
			}
		],
		author_follows: [],
		user_notifications: Array.from({ length: 1001 }, (_, index) => ({
			id: `notification-${index}`,
			user_id: 'user-1',
			author_id: 'user-2',
			fight_id: fightId,
			type: 'new_fight',
			changes: [],
			created_at: '2026-01-01T00:00:00.000Z',
			read_at: null
		})),
		guide_entries: [],
		saved_filters: []
	};
}

describe('export des données du compte', () => {
	it('rassemble toutes les données, pagine les gros historiques et joint les sous-lignes des publications', async () => {
		const { supabase, rangeCalls } = fakeSupabase(fixture());
		const result = await buildAccountExport(supabase, 'user-1');
		expect(result.account).toEqual({ id: 'user-1' });
		expect(result.profile).toMatchObject({ display_name: 'Yatomi', avatar_url: 'https://cdn.discordapp.com/avatars/1/2.png' });
		expect(result.publications).toHaveLength(1);
		expect(result.publications[0]).toMatchObject({
			id: '11111111-1111-4111-8111-111111111111',
			game_version: '3.8.4.9',
			participants: [{ position: 1, class_id: 'iop', level: 200, stuff: null }],
			achievements: ['succes-tournesol'],
			screenshots: [{ storage_path: 'user/fight/a.png', kind: 'fin_combat', caption: 'Fin', position: 0, created_at: '2026-01-01T00:00:00.000Z' }]
		});
		expect(result.timestamps[0]).toMatchObject({
			fight_id: '11111111-1111-4111-8111-111111111111',
			title: 'Tours',
			label: 'Tour 1',
			seconds: 45,
			status: 'approved',
			approved_at: '2026-01-01T00:00:00.000Z',
			approved_by: 'user-2',
			created_at: '2026-01-01T00:00:00.000Z'
		});
		expect(result.favorites).toEqual([expect.objectContaining({ user_id: 'user-1', fight_id: '11111111-1111-4111-8111-111111111111', created_at: '2026-01-02T00:00:00.000Z' })]);
		expect(result.notifications).toHaveLength(1001);
		expect(rangeCalls).toEqual(
			expect.arrayContaining([
				{ table: 'user_notifications', from: 0, to: 999 },
				{ table: 'user_notifications', from: 1000, to: 1999 }
			])
		);
	});

	it('signale une panne en 503 pour le profil, une table ou une sous-ligne de publication', async () => {
		await expect(buildAccountExport(fakeSupabase(fixture(), ['profiles']).supabase, 'user-1')).rejects.toMatchObject({ status: 503 });
		await expect(buildAccountExport(fakeSupabase(fixture(), ['fight_favorites']).supabase, 'user-1')).rejects.toMatchObject({ status: 503 });
		await expect(buildAccountExport(fakeSupabase(fixture(), ['fight_screenshots']).supabase, 'user-1')).rejects.toMatchObject({ status: 503 });
	});
});
