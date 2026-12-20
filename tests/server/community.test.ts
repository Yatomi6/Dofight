import { describe, expect, it, vi } from 'vitest';
import { getFavoriteState, getFightManagementAccess, listFightScreenshotPaths, listFightScreenshots, listFightTimestamps, listUserFavoriteRows, removeFightScreenshotRows, removeFightStorageFiles, removeStoragePaths, uploadFightScreenshots } from '../../src/lib/server/community.js';
import { createSupabaseMock, PNG_BYTES, type FakeQuery } from './testSupabase.js';

const USER = '11111111-1111-4111-8111-111111111111';
const FIGHT = 'combat-test';

function upload(overrides: Partial<Parameters<typeof uploadFightScreenshots>[3][number]> = {}) {
	return {
		file: new File([PNG_BYTES], 'capture.png', { type: 'image/png' }),
		kind: 'autre' as const,
		caption: ' Capture ',
		position: 0,
		...overrides
	};
}

describe('communauté côté serveur — accès et lecture', () => {
	it('détermine l’accès de gestion d’un combat publié pour son auteur, un admin ou un autre membre', async () => {
		const results: Record<string, { data: unknown; error: unknown }> = {
			fights: { data: { author_id: USER, published: true, encounter_id: 'donjon-1' }, error: null },
			admin_users: { data: null, error: null },
			encounters: { data: { kind: 'Donjon' }, error: null }
		};
		const { supabase } = createSupabaseMock({ table: (table) => results[table] ?? { data: null, error: null } });
		await expect(getFightManagementAccess(supabase, FIGHT, USER)).resolves.toMatchObject({ canManage: true });
		await expect(getFightManagementAccess(supabase, FIGHT, 'autre')).resolves.toMatchObject({ canManage: false });
		results.admin_users = { data: { id: 'admin' }, error: null };
		await expect(getFightManagementAccess(supabase, FIGHT, 'admin')).resolves.toMatchObject({ canManage: true });
		results.fights = { data: { author_id: USER, published: true, encounter_id: null }, error: null };
		await expect(getFightManagementAccess(supabase, FIGHT, USER)).resolves.toEqual({ fight: null, canManage: false });
		results.fights = { data: { author_id: USER, published: true, encounter_id: 'donjon-1' }, error: null };
		results.encounters = { data: { kind: 'Quête' }, error: null };
		await expect(getFightManagementAccess(supabase, FIGHT, USER)).resolves.toEqual({ fight: null, canManage: false });
		results.encounters = { data: { kind: 'Donjon' }, error: null };
		results.fights = { data: null, error: { message: 'boom' } };
		await expect(getFightManagementAccess(supabase, FIGHT, USER)).resolves.toBeNull();
		results.fights = { data: { author_id: USER, published: true, encounter_id: 'donjon-1' }, error: null };
		results.encounters = { data: null, error: { message: 'boom' } };
		await expect(getFightManagementAccess(supabase, FIGHT, USER)).resolves.toBeNull();
		results.fights = { data: null, error: null };
		await expect(getFightManagementAccess(supabase, FIGHT, USER)).resolves.toEqual({ fight: null, canManage: false });
	});

	it('lit les captures ordonnées avec leur URL publique et signale une panne en 503', async () => {
		await expect(listFightScreenshots(null, FIGHT)).resolves.toEqual([]);
		const { supabase, queries } = createSupabaseMock({
			table: () => ({
				data: [{ id: 's1', fight_id: FIGHT, storage_path: 'user/fight/a.png', kind: 'fin_combat', caption: 'Fin', position: 0, created_at: '2026-01-01T00:00:00Z' }],
				error: null
			})
		});
		const rows = await listFightScreenshots(supabase, FIGHT);
		expect(rows).toEqual([
			{
				id: 's1',
				kind: 'fin_combat',
				caption: 'Fin',
				url: 'https://storage.example.test/fight-screenshots/user/fight/a.png',
				position: 0,
				created_at: '2026-01-01T00:00:00Z'
			}
		]);
		expect(queries[0].orders.map(([column]) => column)).toEqual(['position', 'created_at', 'id']);
		const failing = createSupabaseMock({ table: () => ({ data: null, error: { message: 'boom' } }) });
		await expect(listFightScreenshots(failing.supabase, FIGHT)).rejects.toMatchObject({ status: 503 });
	});

	it('filtre les timecodes visibles selon le statut et les droits du lecteur', async () => {
		await expect(listFightTimestamps(null, FIGHT, { id: null, canManage: false })).resolves.toEqual([]);
		const rows = [
			{ id: 't1', fight_id: FIGHT, author_id: 'auteur-1', title: 'Tours', label: 'Tour 1', seconds: 30, status: 'approved', created_at: '2026-01-01T00:00:00Z' },
			{ id: 't2', fight_id: FIGHT, author_id: 'auteur-2', title: 'Tours', label: 'Tour 2', seconds: 60, status: 'pending', created_at: '2026-01-01T00:01:00Z' },
			{ id: 't3', fight_id: FIGHT, author_id: null, title: 'Tours', label: 'Tour 3', seconds: 90, status: 'pending', created_at: '2026-01-01T00:02:00Z' }
		];
		const { supabase, queries } = createSupabaseMock({
			table: (table) => (table === 'fight_timestamps' ? { data: rows, error: null } : { data: [{ id: 'auteur-1', display_name: 'Yatomi', avatar_url: 'https://cdn.example.test/a.png' }], error: null })
		});
		const anonymous = await listFightTimestamps(supabase, FIGHT, { id: null, canManage: false });
		expect(anonymous.map((row) => row.id)).toEqual(['t1']);
		expect(anonymous[0]).toMatchObject({ author_name: 'Yatomi', author_avatar_url: 'https://cdn.example.test/a.png' });
		const contributor = await listFightTimestamps(supabase, FIGHT, { id: 'auteur-2', canManage: false });
		expect(contributor.map((row) => row.id)).toEqual(['t1', 't2']);
		expect(contributor[1].author_name).toBeNull();
		const manager = await listFightTimestamps(supabase, FIGHT, { id: null, canManage: true });
		expect(manager).toHaveLength(3);
		expect(queries[0].orders.map(([column]) => column)).toEqual(['seconds', 'created_at']);
		const failing = createSupabaseMock({ table: () => ({ data: null, error: { message: 'boom' } }) });
		await expect(listFightTimestamps(failing.supabase, FIGHT, { id: null, canManage: false })).rejects.toMatchObject({ status: 503 });
	});

	it('lit l’état des favoris, pagine les favoris et remonte les erreurs', async () => {
		await expect(getFavoriteState(null, FIGHT, USER)).resolves.toEqual({ count: 0, favorited: false });
		const mock = createSupabaseMock({
			rpc: (name, args) => {
				expect(name).toBe('get_fight_favorite_count');
				expect(args).toEqual({ p_fight_id: FIGHT });
				return { data: 4, error: null };
			},
			table: () => ({ data: { fight_id: FIGHT }, error: null })
		});
		await expect(getFavoriteState(mock.supabase, FIGHT, USER)).resolves.toEqual({ count: 4, favorited: true });
		await expect(getFavoriteState(mock.supabase, FIGHT, null)).resolves.toEqual({ count: 4, favorited: false });
		const emptyOwn = createSupabaseMock({ rpc: () => ({ data: '3', error: null }), table: () => ({ data: null, error: null }) });
		await expect(getFavoriteState(emptyOwn.supabase, FIGHT, USER)).resolves.toEqual({ count: 3, favorited: false });
		const invalidCount = createSupabaseMock({ rpc: () => ({ data: 'beaucoup', error: null }), table: () => ({ data: null, error: null }) });
		await expect(getFavoriteState(invalidCount.supabase, FIGHT, null)).resolves.toEqual({ count: 0, favorited: false });
		const countFailure = createSupabaseMock({ rpc: () => ({ data: null, error: { message: 'boom' } }), table: () => ({ data: null, error: null }) });
		await expect(getFavoriteState(countFailure.supabase, FIGHT, null)).rejects.toMatchObject({ status: 503 });
		const ownFailure = createSupabaseMock({ rpc: () => ({ data: 1, error: null }), table: () => ({ data: null, error: { message: 'boom' } }) });
		await expect(getFavoriteState(ownFailure.supabase, FIGHT, USER)).rejects.toMatchObject({ status: 503 });

		const favoriteRows = Array.from({ length: 1001 }, (_, index) => ({ fight_id: `fight-${index}`, created_at: '2026-01-01T00:00:00Z' }));
		const paged = createSupabaseMock({
			table: (_table, query: FakeQuery) => {
				const [start, end] = query.range ?? [0, 499];
				return { data: favoriteRows.slice(start, end + 1), error: null };
			}
		});
		const rows = await listUserFavoriteRows(paged.supabase, USER);
		expect(rows).toHaveLength(1001);
		expect(paged.queries.map((query) => query.range)).toEqual([
			[0, 499],
			[500, 999],
			[1000, 1499]
		]);
		const pagedFailure = createSupabaseMock({ table: () => ({ data: null, error: { message: 'boom' } }) });
		await expect(listUserFavoriteRows(pagedFailure.supabase, USER)).rejects.toMatchObject({ status: 503 });
		const pagedInvalid = createSupabaseMock({ table: () => ({ data: [{ fight_id: 42 }], error: null }) });
		await expect(listUserFavoriteRows(pagedInvalid.supabase, USER)).rejects.toThrow();
	});
});

describe('communauté côté serveur — captures et stockage', () => {
	it('refuse les envois invalides avant tout stockage', async () => {
		const mock = createSupabaseMock();
		await expect(uploadFightScreenshots(mock.supabase, FIGHT, USER, [])).resolves.toEqual({ uploaded: [], error: '' });
		const tooMany = Array.from({ length: 7 }, (_, index) => upload({ position: index }));
		expect((await uploadFightScreenshots(mock.supabase, FIGHT, USER, tooMany)).error).toContain('6');
		const badType = upload({ file: new File(['texte'], 'note.txt', { type: 'text/plain' }) });
		expect((await uploadFightScreenshots(mock.supabase, FIGHT, USER, [badType])).error).toContain('PNG');
		const empty = upload({ file: new File([], 'vide.png', { type: 'image/png' }) });
		expect((await uploadFightScreenshots(mock.supabase, FIGHT, USER, [empty])).error).toContain('5 Mo');
		const longCaption = upload({ caption: 'x'.repeat(201) });
		expect((await uploadFightScreenshots(mock.supabase, FIGHT, USER, [longCaption])).error).toContain('200');
		const fakeSignature = upload({ file: new File(['not png'], 'faux.png', { type: 'image/png' }) });
		expect((await uploadFightScreenshots(mock.supabase, FIGHT, USER, [fakeSignature])).error).toContain('image valide');
	});

	it('vérifie les limites existantes et l’unicité de l’écran de fin avant l’envoi', async () => {
		const existing = createSupabaseMock({ table: () => ({ data: [{ kind: 'fin_combat' }], error: null }) });
		expect((await uploadFightScreenshots(existing.supabase, FIGHT, USER, [upload({ kind: 'fin_combat' })])).error).toContain('écran de fin');
		const limited = createSupabaseMock({ table: () => ({ data: Array.from({ length: 5 }, () => ({ kind: 'autre' })), error: null }) });
		expect((await uploadFightScreenshots(limited.supabase, FIGHT, USER, [upload(), upload({ position: 1 })])).error).toContain('6');
		const failure = createSupabaseMock({ table: () => ({ data: null, error: { message: 'boom' } }) });
		expect((await uploadFightScreenshots(failure.supabase, FIGHT, USER, [upload()])).error).toContain('vérifier les captures');
	});

	it('envoie les captures valides, journalise les chemins et annule tout en cas d’échec', async () => {
		const ok = createSupabaseMock({ table: () => ({ data: [], error: null }) });
		const result = await uploadFightScreenshots(ok.supabase, FIGHT, USER, [upload({ position: 2 }), upload({ kind: 'fin_combat', position: 3 })]);
		expect(result.error).toBe('');
		expect(result.uploaded).toHaveLength(2);
		expect(result.uploaded[0]).toMatch(new RegExp(`^${USER}/${FIGHT}/[0-9a-f-]+\\.png$`));
		expect(ok.queries.filter((query) => query.inserted.length > 0)).toHaveLength(2);

		const uploadFailure = createSupabaseMock({
			table: () => ({ data: [], error: null }),
			storage: { upload: () => ({ error: { message: 'boom' } }) }
		});
		const failedUpload = await uploadFightScreenshots(uploadFailure.supabase, FIGHT, USER, [upload()]);
		expect(failedUpload).toEqual({ uploaded: [], error: 'Impossible d’envoyer une capture. Réessaie plus tard.' });

		const insertFailures: Record<string, string> = {
			SCREENSHOT_LIMIT: 'Limite de 6 captures par combat.',
			one_end_screen: 'Un seul écran de fin de combat est autorisé par combat.',
			INVALID_SCREENSHOT_PATH: 'Capture invalide.'
		};
		for (const [message, expected] of Object.entries(insertFailures)) {
			let insertCount = 0;
			const failingInsert = createSupabaseMock({
				table: (_table, query) => {
					if (query.inserted.length) {
						insertCount += 1;
						return { data: null, error: { message, code: message === 'one_end_screen' ? '23505' : '23514' } };
					}
					return { data: [], error: null };
				}
			});
			const response = await uploadFightScreenshots(failingInsert.supabase, FIGHT, USER, [upload()]);
			expect(insertCount).toBe(1);
			expect(response).toEqual({ uploaded: [], error: expected });
			expect(failingInsert.removes).toHaveLength(1);
		}
		const codeFailure = createSupabaseMock({
			table: (_table, query) => (query.inserted.length ? { data: null, error: { code: '23505', message: 'duplicate' } } : { data: [], error: null })
		});
		expect((await uploadFightScreenshots(codeFailure.supabase, FIGHT, USER, [upload({ kind: 'fin_combat' })])).error).toContain('écran de fin');
	});

	it('supprime les lignes de captures et les fichiers du stockage sans échouer sur les erreurs de nettoyage', async () => {
		await expect(removeFightScreenshotRows(createSupabaseMock().supabase, FIGHT, [])).resolves.toEqual({ error: '' });
		const mock = createSupabaseMock({
			table: (_table, query) => (query.deleted ? { data: null, error: null } : { data: [{ id: 's1', storage_path: 'user/fight/a.png' }], error: null })
		});
		await expect(removeFightScreenshotRows(mock.supabase, FIGHT, ['s1'])).resolves.toEqual({ error: '' });
		expect(mock.removes).toEqual([{ bucket: 'fight-screenshots', paths: ['user/fight/a.png'] }]);
		const fetchFailure = createSupabaseMock({ table: () => ({ data: null, error: { message: 'boom' } }) });
		expect((await removeFightScreenshotRows(fetchFailure.supabase, FIGHT, ['s1'])).error).toContain('supprimer');
		const deleteFailure = createSupabaseMock({ table: (_table, query) => (query.deleted ? { data: null, error: { message: 'boom' } } : { data: [], error: null }) });
		expect((await removeFightScreenshotRows(deleteFailure.supabase, FIGHT, ['s1'])).error).toContain('supprimer');

		await expect(listFightScreenshotPaths(createSupabaseMock().supabase, [])).resolves.toEqual([]);
		const pathsMock = createSupabaseMock({ table: () => ({ data: [{ storage_path: 'a.png' }, { storage_path: '' }, { storage_path: 'b.png' }], error: null }) });
		await expect(listFightScreenshotPaths(pathsMock.supabase, [FIGHT])).resolves.toEqual(['a.png', 'b.png']);
		await removeStoragePaths(createSupabaseMock().supabase, []);
		const storageFailure = createSupabaseMock({ storage: { remove: () => Promise.reject(new Error('boom')) } });
		await expect(removeStoragePaths(storageFailure.supabase, ['a.png'])).resolves.toBeUndefined();
		const filesMock = createSupabaseMock({ table: () => ({ data: [{ storage_path: 'user/fight/a.png' }], error: null }) });
		await removeFightStorageFiles(filesMock.supabase, [FIGHT]);
		expect(filesMock.removes[0].paths).toEqual(['user/fight/a.png']);
	});

	it('nettoie les fichiers déjà envoyés quand une insertion échoue après un premier succès', async () => {
		let insertCalls = 0;
		const mock = createSupabaseMock({
			table: (_table, query) => {
				if (query.inserted.length) {
					insertCalls += 1;
					return insertCalls === 1 ? { data: null, error: null } : { data: null, error: { message: 'boom', code: 'XX000' } };
				}
				return { data: [], error: null };
			}
		});
		const result = await uploadFightScreenshots(mock.supabase, FIGHT, USER, [upload(), upload({ position: 1 })]);
		expect(result.error).toContain('enregistrer une capture');
		expect(mock.queries.some((query) => query.deleted)).toBe(true);
		expect(mock.removes).toHaveLength(1);
		expect(mock.removes[0].paths).toHaveLength(2);
	});

	it('accepte les signatures JPEG et WebP valides', async () => {
		const jpeg = new File([Uint8Array.from([0xff, 0xd8, 0xff, 0xe0])], 'capture.jpg', { type: 'image/jpeg' });
		const webp = new File([Uint8Array.from(Buffer.from('RIFF1234WEBP', 'ascii'))], 'capture.webp', { type: 'image/webp' });
		const mock = createSupabaseMock({ table: () => ({ data: [], error: null }) });
		const result = await uploadFightScreenshots(mock.supabase, FIGHT, USER, [upload({ file: jpeg }), upload({ file: webp, position: 1 })]);
		expect(result.error).toBe('');
		expect(result.uploaded[0]).toMatch(/\.jpg$/);
		expect(result.uploaded[1]).toMatch(/\.webp$/);
		expect(vi.isMockFunction(mock.from)).toBe(true);
	});
});
