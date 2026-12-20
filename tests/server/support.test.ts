import { describe, expect, it, vi } from 'vitest';
import { isHttpError } from '@sveltejs/kit';
import { deleteSupportEntry, listActiveSupportEntries, listAdminSupportEntries, saveSupportEntry, withEnvAdsense } from '../../src/lib/server/support.js';
import type { SupportEntry } from '../../src/lib/support.js';

const row = {
	id: '77777777-7777-4777-8777-777777777771',
	kind: 'link',
	title: 'Cagnotte',
	description: 'Aide Dofight',
	url: 'https://exemple.fr/cagnotte',
	image_url: null,
	embed_url: null,
	adsense_client: null,
	adsense_slot: null,
	active: true,
	sort_order: 0,
	created_at: '2026-01-01T00:00:00.000Z',
	updated_at: '2026-01-01T00:00:00.000Z'
};

describe('soutien côté serveur', () => {
	it('lit les entrées actives et se replie proprement sans base ou en erreur', async () => {
		expect(await listActiveSupportEntries(null)).toEqual({ links: [], ads: [], unavailable: false });
		const query = {
			select: () => query,
			eq: () => query,
			order: () => query,
			limit: async () => ({ data: [row], error: null })
		};
		const from = vi.fn(() => query);
		const result = await listActiveSupportEntries({ from } as never);
		expect(from).toHaveBeenCalledWith('support_entries');
		expect(result).toEqual({
			links: [expect.objectContaining({ title: 'Cagnotte', adsenseClient: null })],
			ads: [],
			unavailable: false
		});
		expect(query.limit).toBeDefined();
		const brokenQuery = {
			select: () => brokenQuery,
			eq: () => brokenQuery,
			order: () => brokenQuery,
			limit: async () => ({ data: null, error: { message: 'boom' } })
		};
		expect(await listActiveSupportEntries({ from: vi.fn(() => brokenQuery) } as never)).toEqual({
			links: [],
			ads: [],
			unavailable: true
		});
	});

	it('ajoute l’emplacement AdSense des variables d’environnement sans doublon', () => {
		const base = { links: [], ads: [], unavailable: false };
		const client = 'ca-pub-1234567890123456';
		const slot = '1234567890';
		const added = withEnvAdsense(base, client, slot);
		expect(added.ads).toHaveLength(1);
		expect(added.ads[0]).toMatchObject({
			id: 'env-adsense',
			kind: 'ad',
			title: 'Google AdSense',
			adsenseClient: client,
			adsenseSlot: slot,
			active: true
		});
		expect(base.ads).toHaveLength(0);
		const existingAd: SupportEntry = {
			id: 'id-ad',
			kind: 'ad',
			title: 'AdSense admin',
			description: '',
			url: null,
			imageUrl: null,
			embedUrl: null,
			adsenseClient: 'ca-pub-9999999999999999',
			adsenseSlot: '9876543210',
			active: true,
			sortOrder: 0,
			createdAt: '2026-01-01T00:00:00.000Z',
			updatedAt: '2026-01-01T00:00:00.000Z'
		};
		const withDb = withEnvAdsense({ links: [], ads: [existingAd], unavailable: false }, client, slot);
		expect(withDb.ads).toEqual([existingAd]);
		expect(withEnvAdsense(base, '', slot)).toEqual(base);
		expect(withEnvAdsense(base, 'invalide', slot).ads).toEqual([]);
	});

	it('liste toutes les entrées pour l’administration et signale une erreur en 503', async () => {
		const okQuery = { select: () => okQuery, order: () => okQuery, limit: async () => ({ data: [row], error: null }) };
		expect(await listAdminSupportEntries({ from: vi.fn(() => okQuery) } as never)).toEqual([expect.objectContaining({ id: row.id })]);
		const brokenQuery = {
			select: () => brokenQuery,
			order: () => brokenQuery,
			limit: async () => ({ data: null, error: { message: 'boom' } })
		};
		let caught: unknown;
		try {
			await listAdminSupportEntries({ from: vi.fn(() => brokenQuery) } as never);
		} catch (failure) {
			caught = failure;
		}
		expect(isHttpError(caught) && caught.status).toBe(503);
	});

	it('enregistre un lien, une publicité ou un bloc AdSense avec des champs nettoyés', async () => {
		const insert = vi.fn(async () => ({ error: null }));
		const supabase = { from: vi.fn(() => ({ insert })) };
		const result = await saveSupportEntry(supabase as never, {
			kind: 'ad',
			title: ' Réseau ',
			description: '',
			url: '',
			imageUrl: '',
			embedUrl: 'https://googleads.g.doubleclick.net/slot',
			active: 'on',
			sortOrder: '3'
		});
		expect(result).toEqual({ ok: true, message: 'Entrée de soutien enregistrée.' });
		expect(insert).toHaveBeenCalledWith({
			kind: 'ad',
			title: 'Réseau',
			description: '',
			url: null,
			image_url: null,
			embed_url: 'https://googleads.g.doubleclick.net/slot',
			adsense_client: null,
			adsense_slot: null,
			active: true,
			sort_order: 3
		});

		expect(
			await saveSupportEntry(supabase as never, {
				kind: 'ad',
				title: 'Réseau non autorisé',
				embedUrl: 'https://pub.exemple.fr/slot',
				active: 'on'
			})
		).toMatchObject({ ok: false, status: 400 });
		const adsenseResult = await saveSupportEntry(supabase as never, {
			kind: 'ad',
			title: 'AdSense',
			adsenseClient: 'ca-pub-1234567890123456',
			adsenseSlot: '1234567890',
			active: 'on',
			sortOrder: '4'
		});
		expect(adsenseResult.ok).toBe(true);
		expect(insert).toHaveBeenLastCalledWith({
			kind: 'ad',
			title: 'AdSense',
			description: '',
			url: null,
			image_url: null,
			embed_url: null,
			adsense_client: 'ca-pub-1234567890123456',
			adsense_slot: '1234567890',
			active: true,
			sort_order: 4
		});
		const select = vi.fn(async () => ({ data: [{ id: row.id }], error: null }));
		const eq = vi.fn(() => ({ select }));
		const update = vi.fn(() => ({ eq }));
		const updateResult = await saveSupportEntry({ from: vi.fn(() => ({ update })) } as never, {
			id: row.id,
			kind: 'link',
			title: 'Lien',
			description: '',
			url: 'https://exemple.fr',
			imageUrl: '',
			embedUrl: '',
			active: 'on',
			sortOrder: 0
		});
		expect(updateResult.ok).toBe(true);
		expect(eq).toHaveBeenCalledWith('id', row.id);
		expect(select).toHaveBeenCalledWith('id');
		const missing = await saveSupportEntry(
			{
				from: vi.fn(() => ({ update: () => ({ eq: () => ({ select: async () => ({ data: [], error: null }) }) }) }))
			} as never,
			{
				id: row.id,
				kind: 'link',
				title: 'Lien',
				url: 'https://exemple.fr',
				active: 'on'
			}
		);
		expect(missing).toMatchObject({ ok: false, status: 404 });
		expect(await saveSupportEntry(supabase as never, { kind: 'link', title: '', url: 'nope' })).toMatchObject({
			ok: false,
			status: 400
		});
		expect(await saveSupportEntry(supabase as never, { kind: 'link', title: 'Lien', url: 'http://exemple.fr', active: 'on' })).toMatchObject({ ok: false, status: 400 });
		expect(await saveSupportEntry(null, { kind: 'link', title: 'Lien', url: 'https://exemple.fr' })).toMatchObject({
			ok: false,
			status: 503
		});
		const failing = { from: vi.fn(() => ({ insert: vi.fn(async () => ({ error: { message: 'boom' } })) })) };
		expect(await saveSupportEntry(failing as never, { kind: 'link', title: 'Lien', url: 'https://exemple.fr', active: 'on' })).toMatchObject({ ok: false, status: 503 });
		const limited = {
			from: vi.fn(() => ({ insert: vi.fn(async () => ({ error: { message: 'SUPPORT_LIMIT_REACHED' } })) }))
		};
		expect(await saveSupportEntry(limited as never, { kind: 'link', title: 'Lien', url: 'https://exemple.fr', active: 'on' })).toMatchObject({ ok: false, status: 409 });
	});

	it('supprime une entrée par identifiant', async () => {
		const eq = vi.fn(async () => ({ error: null }));
		const del = vi.fn(() => ({ eq }));
		const supabase = { from: vi.fn(() => ({ delete: del })) };
		expect(await deleteSupportEntry(supabase as never, row.id)).toEqual({
			ok: true,
			message: 'Entrée de soutien supprimée.'
		});
		expect(eq).toHaveBeenCalledWith('id', row.id);
		expect(await deleteSupportEntry(supabase as never, 'pas-uuid')).toMatchObject({ ok: false, status: 400 });
		expect(await deleteSupportEntry(null, row.id)).toMatchObject({ ok: false, status: 503 });
		const failing = {
			from: vi.fn(() => ({ delete: () => ({ eq: vi.fn(async () => ({ error: { message: 'boom' } })) }) }))
		};
		expect(await deleteSupportEntry(failing as never, row.id)).toMatchObject({ ok: false, status: 503 });
	});
});
