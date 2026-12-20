import { describe, expect, it, vi } from 'vitest';
import { countUnreadNotifications, getFollowState, listFollowedAuthors, listUserNotifications } from '../../src/lib/server/follows.js';
import { createSupabaseMock, type FakeQuery } from './testSupabase.js';

const USER = '11111111-1111-4111-8111-111111111111';
const AUTHOR = '22222222-2222-4222-8222-222222222222';

describe('suivis et notifications côté serveur', () => {
	it('lit le compteur et l’état de suivi, avec repli sans Supabase et erreur 503', async () => {
		await expect(getFollowState(null, AUTHOR, USER)).resolves.toEqual({ count: 0, following: false });
		const mock = createSupabaseMock({
			rpc: (name, args) => {
				expect(name).toBe('get_author_follower_count');
				expect(args).toEqual({ p_author_id: AUTHOR });
				return { data: 7, error: null };
			},
			table: () => ({ data: { author_id: AUTHOR }, error: null })
		});
		await expect(getFollowState(mock.supabase, AUTHOR, USER)).resolves.toEqual({ count: 7, following: true });
		await expect(getFollowState(mock.supabase, AUTHOR, null)).resolves.toEqual({ count: 7, following: false });
		const absent = createSupabaseMock({ rpc: () => ({ data: 2, error: null }), table: () => ({ data: null, error: null }) });
		await expect(getFollowState(absent.supabase, AUTHOR, USER)).resolves.toEqual({ count: 2, following: false });
		const invalid = createSupabaseMock({ rpc: () => ({ data: 'n’importe quoi', error: null }), table: () => ({ data: null, error: null }) });
		await expect(getFollowState(invalid.supabase, AUTHOR, null)).resolves.toEqual({ count: 0, following: false });
		const rpcFailure = createSupabaseMock({ rpc: () => ({ data: null, error: { message: 'boom' } }), table: () => ({ data: null, error: null }) });
		await expect(getFollowState(rpcFailure.supabase, AUTHOR, null)).rejects.toMatchObject({ status: 503 });
		const ownFailure = createSupabaseMock({ rpc: () => ({ data: 1, error: null }), table: () => ({ data: null, error: { message: 'boom' } }) });
		await expect(getFollowState(ownFailure.supabase, AUTHOR, USER)).rejects.toMatchObject({ status: 503 });
	});

	it('pagine les auteurs suivis et complète les profils absents', async () => {
		const followed = Array.from({ length: 1001 }, (_, index) => ({ author_id: `author-${index}`, created_at: '2026-01-01T00:00:00Z' }));
		const mock = createSupabaseMock({
			table: (table, query: FakeQuery) => {
				if (table === 'author_follows') {
					const [start, end] = query.range ?? [0, 499];
					return { data: followed.slice(start, end + 1), error: null };
				}
				return {
					data: [
						{ id: 'author-0', display_name: 'Yatomi', avatar_url: 'https://cdn.example.test/a.png' },
						{ id: 'author-1', display_name: null, avatar_url: null }
					],
					error: null
				};
			}
		});
		const authors = await listFollowedAuthors(mock.supabase, USER);
		expect(authors).toHaveLength(1001);
		expect(authors[0]).toEqual({ id: 'author-0', name: 'Yatomi', avatarUrl: 'https://cdn.example.test/a.png', createdAt: '2026-01-01T00:00:00Z' });
		expect(authors[1]).toEqual({ id: 'author-1', name: 'Auteur Dofight', avatarUrl: null, createdAt: '2026-01-01T00:00:00Z' });
		expect(authors[2]).toEqual({ id: 'author-2', name: 'Auteur Dofight', avatarUrl: null, createdAt: '2026-01-01T00:00:00Z' });
		expect(mock.queries.filter((query) => query.table === 'author_follows').map((query) => query.range)).toEqual([
			[0, 499],
			[500, 999],
			[1000, 1499]
		]);
		const failing = createSupabaseMock({ table: () => ({ data: null, error: { message: 'boom' } }) });
		await expect(listFollowedAuthors(failing.supabase, USER)).rejects.toMatchObject({ status: 503 });
		const invalid = createSupabaseMock({ table: () => ({ data: [{ author_id: 42 }], error: null }) });
		await expect(listFollowedAuthors(invalid.supabase, USER)).rejects.toThrow();
		const empty = createSupabaseMock({ table: () => ({ data: [], error: null }) });
		await expect(listFollowedAuthors(empty.supabase, USER)).resolves.toEqual([]);
	});

	it('assemble les notifications, signale les combats indisponibles et applique la limite', async () => {
		const rows = [
			{
				id: 'n1',
				type: 'fight_updated',
				fight_id: 'combat-1',
				author_id: AUTHOR,
				changes: ['turns', 'version'],
				created_at: '2026-01-02T00:00:00Z',
				read_at: null
			},
			{
				id: 'n2',
				type: 'new_fight',
				fight_id: 'combat-supprime',
				author_id: null,
				changes: [],
				created_at: '2026-01-01T00:00:00Z',
				read_at: '2026-01-03T00:00:00Z'
			},
			{
				id: 'n3',
				type: 'new_fight',
				fight_id: null,
				author_id: AUTHOR,
				changes: [],
				created_at: '2025-12-31T00:00:00Z',
				read_at: null
			}
		];
		const mock = createSupabaseMock({
			table: (table, query) => {
				if (table === 'user_notifications') return { data: rows.slice(0, query.limit), error: null };
				if (table === 'fight_catalogue') return { data: [{ id: 'combat-1', title: 'Combat 1' }], error: null };
				if (table === 'profiles') return { data: [{ id: AUTHOR, display_name: 'Yatomi', avatar_url: null }], error: null };
				return { data: [], error: null };
			}
		});
		const result = await listUserNotifications(mock.supabase, USER, 2);
		expect(result.hasMore).toBe(true);
		expect(result.items).toHaveLength(2);
		expect(result.items[0]).toEqual({
			id: 'n1',
			type: 'fight_updated',
			fightId: 'combat-1',
			fightTitle: 'Combat 1',
			fightAvailable: true,
			authorId: AUTHOR,
			authorName: 'Yatomi',
			authorAvatarUrl: null,
			changes: ['turns', 'version'],
			createdAt: '2026-01-02T00:00:00Z',
			readAt: null
		});
		expect(result.items[1]).toMatchObject({
			id: 'n2',
			fightTitle: 'Combat non disponible',
			fightAvailable: false,
			authorName: 'Auteur Dofight',
			authorAvatarUrl: null,
			changes: []
		});
		expect(mock.queries.find((query) => query.table === 'user_notifications')?.limit).toBe(3);
		expect(mock.queries.find((query) => query.table === 'fight_catalogue')?.ins).toEqual([
			['id', ['combat-1', 'combat-supprime']],
			['kind', ['Donjon']]
		]);

		const noReferences = createSupabaseMock({
			table: (table) => (table === 'user_notifications' ? { data: [rows[2]], error: null } : { data: null, error: { message: 'boom' } })
		});
		const single = await listUserNotifications(noReferences.supabase, USER, 50);
		expect(single).toMatchObject({
			hasMore: false,
			items: [{ fightId: null, fightTitle: 'Combat non disponible', fightAvailable: false, authorId: AUTHOR, authorName: 'Auteur Dofight' }]
		});
		const failing = createSupabaseMock({ table: () => ({ data: null, error: { message: 'boom' } }) });
		await expect(listUserNotifications(failing.supabase, USER)).rejects.toMatchObject({ status: 503 });
		const invalid = createSupabaseMock({ table: () => ({ data: [{ id: 42 }], error: null }) });
		await expect(listUserNotifications(invalid.supabase, USER)).rejects.toThrow();
		const empty = createSupabaseMock({ table: () => ({ data: [], error: null }) });
		await expect(listUserNotifications(empty.supabase, USER)).resolves.toEqual({ items: [], hasMore: false });
	});

	it('compte les notifications non lues et remonte zéro avec un avertissement en cas de panne', async () => {
		const mock = createSupabaseMock({ table: () => ({ data: null, count: 5, error: null }) });
		await expect(countUnreadNotifications(mock.supabase, USER)).resolves.toBe(5);
		expect(mock.queries[0].selectArgs[0]).toEqual(['id', { count: 'exact', head: true }]);
		expect(mock.queries[0].eqs).toEqual([['user_id', USER]]);
		expect(mock.queries[0].isFilters).toEqual([['read_at', null]]);
		const empty = createSupabaseMock({ table: () => ({ data: null, count: null, error: null }) });
		await expect(countUnreadNotifications(empty.supabase, USER)).resolves.toBe(0);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		const failing = createSupabaseMock({ table: () => ({ data: null, error: { message: 'base indisponible' } }) });
		await expect(countUnreadNotifications(failing.supabase, USER)).resolves.toBe(0);
		expect(warn).toHaveBeenCalledWith('Notifications non lues indisponibles :', 'base indisponible');
		warn.mockRestore();
	});
});
