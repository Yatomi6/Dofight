import { it, expect, vi } from 'vitest';
import { readScreenshotForm } from '../../src/lib/server/publication.js';
import { actions } from '../../src/routes/compte/+page.server.js';
import { GET } from '../../src/routes/api/captures/[id]/+server.js';
import { createSupabaseMock } from './testSupabase.js';

it('mesure le multipart et borne la somme des captures côté serveur', async () => {
	for (const size of [3500000, 3500001]) {
		const data = new FormData();
		data.set('screenshotManifest', JSON.stringify([0, 1].map((fileIndex) => ({ type: 'new', kind: 'autre', caption: 'test', fileIndex }))));
		for (const length of [1500000, size - 1500000]) data.append('screenshots', new File([new Uint8Array(length)], 'test.png', { type: 'image/png' }));
		data.set('description', 'é'.repeat(10000));
		const bytes = (await new Response(data).arrayBuffer()).byteLength;
		expect(bytes).toBeGreaterThan(size);
		expect(bytes).toBeLessThan(4500000);
		expect(Boolean(readScreenshotForm(data).error)).toBe(size > 3500000);
	}
});
it('ne termine pas la suppression en cas d’inventaire illisible ou de retrait refusé', async () => {
	for (const data of [null, ['fichier.png']]) {
		const rpc = vi.fn(async () => ({ data, error: data ? null : { message: 'indisponible' } }));
		const supabase = { rpc, storage: { from: () => ({ remove: async () => ({ data: [], error: null }) }) } };
		const confirmation = new FormData();
		confirmation.set('confirmation', 'SUPPRIMER');
		confirmation.set('owner', 'a');
		const result = await actions.deleteAccount({ locals: { supabase, getUser: async () => ({ id: 'a' }) }, request: { formData: async () => confirmation } } as never);
		expect(result).toMatchObject({ status: 503 });
		expect(rpc).toHaveBeenCalledTimes(1);
	}
});
it('ne lit pas le stockage si la référence est masquée et interdit le cache des images', async () => {
	const params = { id: crypto.randomUUID() };
	const download = vi.fn(async () => ({ data: new Blob(['image'], { type: 'image/png' }), error: null }));
	for (const visible of [false, true]) {
		const mock = createSupabaseMock({ table: () => ({ data: visible ? { storage_path: 'test.png' } : null, error: null }) });
		const supabase = { from: mock.from, storage: { from: () => ({ download }) } };
		const response = GET({ params, locals: { supabase } } as never);
		if (!visible) {
			await expect(response).rejects.toMatchObject({ status: 404 });
			expect(download).not.toHaveBeenCalled();
		} else expect((await response).headers.get('cache-control')).toBe('private, no-store');
	}
});
