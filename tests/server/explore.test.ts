import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PUBLIC_FIGHT_KINDS } from '../../src/lib/catalogue.js';
import { getAchievementDetails, getClassDetails, getLeaderboard, getPublicationActivity, listBestFights, listPublicAchievements, listSitemapGuides, ACHIEVEMENTS_PAGE_SIZE, BEST_FIGHTS_PAGE_SIZE } from '../../src/lib/server/explore.js';
import { getDungeonDetails } from '../../src/lib/server/catalogue.js';
import { createSupabaseMock, type FakeQuery } from './testSupabase.js';

vi.mock('../../src/lib/server/catalogue.js', async (importOriginal) => {
	const actual = await importOriginal<typeof import('../../src/lib/server/catalogue.js')>();
	return { ...actual, getDungeonDetails: vi.fn() };
});

const dungeonDetails = {
	encounter: { id: 'donjon-1', title: 'Donjon 1', kind: 'Donjon', level: 200 },
	bosses: [{ name: 'Boss', image: null }],
	achievements: [{ id: 'succes-1', encounter_id: 'donjon-1', name: 'Succès 1', image: 'https://cdn.example.test/s.png' }]
};

function fightRow(overrides: Record<string, unknown> = {}) {
	return {
		id: 'combat-1',
		title: 'Donjon 1',
		kind: 'Donjon',
		level: 200,
		team: ['Crâ'],
		participants: [{ class_id: 'cra', name: 'Crâ', level: 200, stuff: null, image: null }],
		turns: 5,
		duration_seconds: 120,
		video_url: 'https://example.test/video',
		description: 'Description',
		game_version: '3.8.4.9',
		bosses: ['Boss'],
		boss_details: [{ name: 'Boss', image: null }],
		achievements: [],
		achievement_details: [],
		encounter_id: 'donjon-1',
		author_id: 'auteur-1',
		author_name: 'Yatomi',
		author_avatar_url: null,
		created_at: '2026-01-01T00:00:00Z',
		group_size: 1,
		min_level: 200,
		max_level: 200,
		...overrides
	};
}

beforeEach(() => {
	vi.mocked(getDungeonDetails).mockReset();
	vi.mocked(getDungeonDetails).mockResolvedValue(dungeonDetails as never);
});

describe('exploration et palmarès côté serveur', () => {
	it('liste les meilleurs combats par donjon, classe ou succès avec le bon tri et la pagination', async () => {
		expect(await listBestFights(null, { type: 'dungeon', encounterId: 'donjon-1' }, 'duree')).toEqual({
			fights: [],
			total: 0,
			page: 1,
			pageSize: BEST_FIGHTS_PAGE_SIZE,
			totalPages: 1
		});
		const mock = createSupabaseMock({
			table: (table) => (table === 'fight_catalogue' ? { data: [fightRow()], count: 25, error: null } : { data: [], error: null }),
			rpc: () => ({ data: [], error: null })
		});
		const dungeon = await listBestFights(mock.supabase, { type: 'dungeon', encounterId: 'donjon-1' }, 'duree');
		expect(dungeon).toMatchObject({ total: 25, page: 1, totalPages: 2 });
		expect(dungeon.fights[0]).toMatchObject({ id: 'combat-1', badges: [] });
		const dungeonQuery = mock.queries.find((query) => query.table === 'fight_catalogue');
		expect(dungeonQuery?.eqs).toContainEqual(['encounter_id', 'donjon-1']);
		expect(dungeonQuery?.ins).toContainEqual(['kind', PUBLIC_FIGHT_KINDS]);
		expect(dungeonQuery?.orders).toEqual([
			['duration_seconds', { ascending: true }],
			['turns', { ascending: true }],
			['created_at', { ascending: false }],
			['id', { ascending: true }]
		]);
		expect(dungeonQuery?.range).toEqual([0, 19]);
		expect(dungeonQuery?.selectArgs[0][1]).toEqual({ count: 'exact' });

		const classMock = createSupabaseMock({ table: (table) => (table === 'fight_catalogue' ? { data: [fightRow()], count: 1, error: null } : { data: [], error: null }) });
		await listBestFights(classMock.supabase, { type: 'class', className: 'Crâ' }, 'tours');
		const classQuery = classMock.queries.find((query) => query.table === 'fight_catalogue');
		expect(classQuery?.contains).toEqual([['team', ['Crâ']]]);
		expect(classQuery?.orders).toEqual([
			['turns', { ascending: true }],
			['duration_seconds', { ascending: true }],
			['created_at', { ascending: false }],
			['id', { ascending: true }]
		]);

		const achievementMock = createSupabaseMock({ table: (table) => (table === 'fight_catalogue' ? { data: [fightRow()], count: 1, error: null } : { data: [], error: null }) });
		await listBestFights(achievementMock.supabase, { type: 'achievement', achievementId: 'succes-1' }, 'niveau');
		const achievementQuery = achievementMock.queries.find((query) => query.table === 'fight_catalogue');
		expect(achievementQuery?.filters).toEqual([['achievement_details', 'cs', JSON.stringify([{ id: 'succes-1' }])]]);
		expect(achievementQuery?.orders).toEqual([
			['min_level', { ascending: true }],
			['max_level', { ascending: true }],
			['group_size', { ascending: true }],
			['duration_seconds', { ascending: true }],
			['id', { ascending: true }]
		]);

		const recentMock = createSupabaseMock({ table: (table) => (table === 'fight_catalogue' ? { data: [], count: 0, error: null } : { data: [], error: null }) });
		await listBestFights(recentMock.supabase, { type: 'dungeon', encounterId: 'donjon-1' }, 'recent');
		expect(recentMock.queries.find((query) => query.table === 'fight_catalogue')?.orders).toEqual([
			['created_at', { ascending: false }],
			['id', { ascending: true }]
		]);
	});

	it('ramène une page hors limites et gère PGRST103 sans perdre la pagination', async () => {
		const ranges: ([number, number] | undefined)[] = [];
		const pgrst = createSupabaseMock({
			table: (table, query: FakeQuery) => {
				if (table !== 'fight_catalogue') return { data: [], error: null };
				ranges.push(query.range);
				if (query.range?.[0] === 20) return { data: null, count: null, error: { code: 'PGRST103', message: 'Range not satisfiable' } };
				return { data: [fightRow({ id: `fight-${query.range?.[0]}` })], count: 45, error: null };
			}
		});
		const result = await listBestFights(pgrst.supabase, { type: 'dungeon', encounterId: 'donjon-1' }, 'recent', 2);
		expect(result).toMatchObject({ page: 3, total: 45, totalPages: 3 });
		expect(result.fights[0].id).toBe('fight-40');
		expect(ranges).toEqual([
			[20, 39],
			[0, 19],
			[40, 59]
		]);

		const clampRanges: ([number, number] | undefined)[] = [];
		const clamp = createSupabaseMock({
			table: (table, query: FakeQuery) => {
				if (table !== 'fight_catalogue') return { data: [], error: null };
				clampRanges.push(query.range);
				if (query.range?.[0] === (99 - 1) * 20) return { data: [], count: 25, error: null };
				return { data: [fightRow()], count: 25, error: null };
			}
		});
		const clamped = await listBestFights(clamp.supabase, { type: 'dungeon', encounterId: 'donjon-1' }, 'recent', 99);
		expect(clamped).toMatchObject({ page: 2, total: 25, totalPages: 2 });
		expect(clampRanges).toEqual([
			[1960, 1979],
			[20, 39]
		]);

		const pageErrors = createSupabaseMock({
			table: (table, query: FakeQuery) => {
				if (table !== 'fight_catalogue') return { data: [], error: null };
				return query.range?.[0] === 20 ? { data: null, error: { code: 'PGRST103', message: 'boom' } } : { data: null, error: { message: 'boom' } };
			}
		});
		await expect(listBestFights(pageErrors.supabase, { type: 'dungeon', encounterId: 'donjon-1' }, 'recent', 2)).rejects.toMatchObject({ status: 503 });
		const failing = createSupabaseMock({ table: () => ({ data: null, error: { message: 'boom' } }) });
		await expect(listBestFights(failing.supabase, { type: 'dungeon', encounterId: 'donjon-1' }, 'recent')).rejects.toMatchObject({ status: 503 });
		const limitedPage = createSupabaseMock({
			table: (table, query: FakeQuery) => {
				if (table !== 'fight_catalogue') return { data: [], error: null };
				return query.range?.[0] === 1960 ? { data: [], count: 25, error: null } : { data: null, error: { message: 'boom' } };
			}
		});
		await expect(listBestFights(limitedPage.supabase, { type: 'dungeon', encounterId: 'donjon-1' }, 'recent', 99)).rejects.toMatchObject({ status: 503 });
		const invalid = createSupabaseMock({ table: (table) => (table === 'fight_catalogue' ? { data: [{ id: 42 }], count: 1, error: null } : { data: [], error: null }) });
		await expect(listBestFights(invalid.supabase, { type: 'dungeon', encounterId: 'donjon-1' }, 'recent')).rejects.toThrow();
	});

	it('lit le palmarès et l’activité des publications via les RPC', async () => {
		await expect(getLeaderboard(null, 'all')).resolves.toEqual([]);
		await expect(getPublicationActivity(null, '30d')).resolves.toEqual([]);
		const leaderboardRow = {
			rank_position: 1,
			author_id: 'auteur-1',
			display_name: 'Yatomi',
			author_avatar_url: null,
			fight_count: 3,
			dungeon_count: 2,
			achievement_count: 1,
			favorite_count: 4,
			total_duration_seconds: 900
		};
		const mock = createSupabaseMock({
			rpc: (name, args) => {
				if (name === 'get_contributor_leaderboard') {
					expect(args).toEqual({ p_period: 'month' });
					return { data: [leaderboardRow], error: null };
				}
				expect(name).toBe('get_publication_activity');
				expect(args).toEqual({ p_range: '24h' });
				return { data: [{ bucket_start: '2026-01-01T00:00:00Z', count: '2' }], error: null };
			}
		});
		await expect(getLeaderboard(mock.supabase, 'month')).resolves.toEqual([leaderboardRow]);
		await expect(getPublicationActivity(mock.supabase, '24h')).resolves.toEqual([{ bucket_start: '2026-01-01T00:00:00Z', count: 2 }]);
		const failing = createSupabaseMock({ rpc: () => ({ data: null, error: { message: 'boom' } }) });
		await expect(getLeaderboard(failing.supabase, 'all')).rejects.toMatchObject({ status: 503 });
		await expect(getPublicationActivity(failing.supabase, '30d')).rejects.toMatchObject({ status: 503 });
		const invalid = createSupabaseMock({ rpc: () => ({ data: [{ bucket_start: '' }], error: null }) });
		await expect(getLeaderboard(invalid.supabase, 'all')).rejects.toThrow();
		await expect(getPublicationActivity(invalid.supabase, '30d')).rejects.toThrow();
	});

	it('lit les détails d’une classe et d’un succès', async () => {
		await expect(getClassDetails(null, 'cra')).resolves.toBeUndefined();
		await expect(getAchievementDetails(null, 'succes-1')).resolves.toBeUndefined();
		const classMock = createSupabaseMock({ table: () => ({ data: { id: 'cra', name: 'Crâ', image: null }, error: null }) });
		await expect(getClassDetails(classMock.supabase, 'cra')).resolves.toEqual({ id: 'cra', name: 'Crâ', image: null });
		const classAbsent = createSupabaseMock({ table: () => ({ data: null, error: null }) });
		await expect(getClassDetails(classAbsent.supabase, 'inconnue')).resolves.toBeUndefined();
		const classInvalid = createSupabaseMock({ table: () => ({ data: { id: 42 }, error: null }) });
		await expect(getClassDetails(classInvalid.supabase, 'cra')).resolves.toBeUndefined();
		const classFailure = createSupabaseMock({ table: () => ({ data: null, error: { message: 'boom' } }) });
		await expect(getClassDetails(classFailure.supabase, 'cra')).rejects.toMatchObject({ status: 503 });

		const achievementMock = createSupabaseMock({ table: () => ({ data: { id: 'succes-1', encounter_id: 'donjon-1', name: 'Succès 1', image: null }, error: null }) });
		const details = await getAchievementDetails(achievementMock.supabase, 'succes-1');
		expect(details?.achievement).toEqual({ id: 'succes-1', encounter_id: 'donjon-1', name: 'Succès 1', image: null });
		expect(details?.dungeon.encounter.id).toBe('donjon-1');
		expect(getDungeonDetails).toHaveBeenCalledWith(achievementMock.supabase, 'donjon-1');
		const achievementAbsent = createSupabaseMock({ table: () => ({ data: null, error: null }) });
		await expect(getAchievementDetails(achievementAbsent.supabase, 'inconnu')).resolves.toBeUndefined();
		const achievementFailure = createSupabaseMock({ table: () => ({ data: null, error: { message: 'boom' } }) });
		await expect(getAchievementDetails(achievementFailure.supabase, 'succes-1')).rejects.toMatchObject({ status: 503 });
		vi.mocked(getDungeonDetails).mockResolvedValueOnce(undefined);
		const missingDungeon = createSupabaseMock({ table: () => ({ data: { id: 'succes-1', encounter_id: 'donjon-1', name: 'Succès 1', image: null }, error: null }) });
		await expect(getAchievementDetails(missingDungeon.supabase, 'succes-1')).resolves.toBeUndefined();
	});

	it('pagine les succès publics, nettoie la recherche et ramène une page hors limites', async () => {
		expect(await listPublicAchievements(null, '')).toEqual({ achievements: [], total: 0, page: 1, pageSize: ACHIEVEMENTS_PAGE_SIZE, totalPages: 1 });
		const row = { id: 'succes-1', encounter_id: 'donjon-1', name: 'Succès 1', image: null, encounter_title: 'Donjon 1', total_count: 130 };
		const mock = createSupabaseMock({ rpc: () => ({ data: [row], error: null }) });
		const first = await listPublicAchievements(mock.supabase, 'tour%_100', 1);
		expect(first).toEqual({ achievements: [{ id: 'succes-1', encounter_id: 'donjon-1', name: 'Succès 1', image: null, encounter_title: 'Donjon 1' }], total: 130, page: 1, pageSize: 60, totalPages: 3 });
		expect(mock.rpcCalls[0]).toEqual({ name: 'list_public_achievements', args: { p_query: 'tour 100', p_limit: 60, p_offset: 0 } });

		const offsets: number[] = [];
		const outOfRange = createSupabaseMock({
			rpc: (name, args) => {
				if (name === 'count_public_achievements') {
					expect(args).toEqual({ p_query: 'tour' });
					return { data: 130, error: null };
				}
				const offset = Number(args?.p_offset);
				offsets.push(offset);
				return { data: offset === 120 ? [row] : [], error: null };
			}
		});
		const clamped = await listPublicAchievements(outOfRange.supabase, 'tour', 9);
		expect(clamped).toMatchObject({ total: 130, page: 3, totalPages: 3 });
		expect(clamped.achievements).toHaveLength(1);
		expect(offsets).toEqual([480, 120]);
		expect(outOfRange.rpcCalls.map((call) => call.name)).toEqual(['list_public_achievements', 'count_public_achievements', 'list_public_achievements']);
		const failing = createSupabaseMock({ rpc: () => ({ data: null, error: { message: 'boom' } }) });
		await expect(listPublicAchievements(failing.supabase, '')).rejects.toMatchObject({ status: 503 });
		const countFailure = createSupabaseMock({
			rpc: (name, args) => (name === 'count_public_achievements' ? { data: null, error: { message: 'boom' } } : { data: args?.p_offset === 0 ? [] : [], error: null })
		});
		await expect(listPublicAchievements(countFailure.supabase, 'tour', 2)).rejects.toMatchObject({ status: 503 });
		const invalid = createSupabaseMock({ rpc: () => ({ data: [{ id: 42 }], error: null }) });
		await expect(listPublicAchievements(invalid.supabase, '')).rejects.toThrow();
		const refetchFailure = createSupabaseMock({
			rpc: (name, args) => {
				if (name === 'count_public_achievements') return { data: 130, error: null };
				return args?.p_offset === 0 ? { data: [row], error: null } : { data: null, error: { message: 'boom' } };
			}
		});
		await expect(listPublicAchievements(refetchFailure.supabase, 'tour', 9)).rejects.toMatchObject({ status: 503 });
	});

	it('construit le plan du site des guides en filtrant les succès des donjons publics', async () => {
		await expect(listSitemapGuides(null)).resolves.toEqual({ dungeons: [], classes: [], achievements: [] });
		const achievements = Array.from({ length: 1001 }, (_, index) => ({
			id: `succes-${index}`,
			encounter_id: index === 1000 ? 'donjon-1' : index === 999 ? 'quete-1' : 'donjon-1'
		}));
		const mock = createSupabaseMock({
			table: (table, query: FakeQuery) => {
				if (table === 'encounters') return { data: [{ id: 'donjon-1' }, { id: 'donjon-2' }], error: null };
				if (table === 'classes') return { data: [{ id: 'cra' }, { id: 'iop' }], error: null };
				const [start, end] = query.range ?? [0, 999];
				return { data: achievements.slice(start, end + 1), error: null };
			}
		});
		const sitemap = await listSitemapGuides(mock.supabase);
		expect(sitemap.dungeons).toEqual(['donjon-1', 'donjon-2']);
		expect(sitemap.classes).toEqual(['cra', 'iop']);
		expect(sitemap.achievements).toHaveLength(1000);
		expect(sitemap.achievements).toContain('succes-1000');
		expect(sitemap.achievements).not.toContain('succes-999');
		expect(mock.queries.filter((query) => query.table === 'achievements').map((query) => query.range)).toEqual([
			[0, 999],
			[1000, 1999]
		]);
		const encountersFailure = createSupabaseMock({ table: (table) => ({ data: table === 'classes' ? [{ id: 'cra' }] : null, error: table === 'encounters' ? { message: 'boom' } : null }) });
		await expect(listSitemapGuides(encountersFailure.supabase)).rejects.toMatchObject({ status: 503 });
		const achievementsFailure = createSupabaseMock({
			table: (table) => {
				if (table === 'encounters') return { data: [{ id: 'donjon-1' }], error: null };
				if (table === 'classes') return { data: [{ id: 'cra' }], error: null };
				return { data: null, error: { message: 'boom' } };
			}
		});
		await expect(listSitemapGuides(achievementsFailure.supabase)).rejects.toMatchObject({ status: 503 });
		const invalid = createSupabaseMock({
			table: (table) => {
				if (table === 'encounters') return { data: [{ id: 'donjon-1' }], error: null };
				if (table === 'classes') return { data: [], error: null };
				return { data: [{ id: 42 }], error: null };
			}
		});
		await expect(listSitemapGuides(invalid.supabase)).rejects.toThrow();
	});
});
