import { describe, expect, it } from 'vitest';
import { parseStoredDraft, serializeDraft } from '../../src/lib/publicationDraft.js';

const classes = [{ id: 'cra' }, { id: 'iop' }];

describe('brouillon de publication', () => {
	it('relit un brouillon valide et borne les valeurs', () => {
		const raw = JSON.stringify({
			description: 'Mon combat',
			turns: 12,
			durationMinutes: 90,
			videoUrl: 'https://exemple.test/video',
			gameVersion: '3.8.3.6',
			encounterId: 'grange-du-tournesol',
			title: 'Grange',
			achievements: ['succes-tournesol', 42],
			slots: [
				{ classId: 'cra', level: '180', stuff: 'Stuff' },
				{ classId: 'inconnue', level: '200', stuff: '' },
				{ classId: 'iop', level: '999', stuff: 'x'.repeat(2500) }
			]
		});
		const draft = parseStoredDraft(raw, classes);
		expect(draft).toMatchObject({
			description: 'Mon combat',
			turns: 12,
			hours: 1,
			minutes: 30,
			seconds: 0,
			gameVersion: '3.8.3.6',
			encounterId: 'grange-du-tournesol',
			achievements: ['succes-tournesol']
		});
		expect(draft?.slots).toEqual([
			{ classId: 'cra', level: '180', stuff: 'Stuff' },
			{ classId: 'iop', level: '200', stuff: 'x'.repeat(2000) }
		]);
	});

	it('refuse un contenu illisible ou vide et relit l’ancien format team/levels/stuffs', () => {
		expect(parseStoredDraft(null, classes)).toBeNull();
		expect(parseStoredDraft('{', classes)).toBeNull();
		expect(parseStoredDraft('[]', classes)).toBeNull();
		const legacy = JSON.stringify({
			team: ['cra', 'inconnue'],
			levels: { cra: 150 },
			stuffs: { cra: 'Équipement' },
			achievements: ['a', 'b']
		});
		expect(parseStoredDraft(legacy, classes)).toMatchObject({
			turns: 8,
			hours: 0,
			minutes: 5,
			slots: [{ classId: 'cra', level: '150', stuff: 'Équipement' }],
			achievements: ['a', 'b']
		});
	});

	it('sérialise l’état du formulaire sans perte', () => {
		const state = {
			encounterId: 'donjon',
			description: 'Texte',
			turns: 15,
			hours: 0,
			minutes: 7,
			seconds: 30,
			videoUrl: 'https://exemple.test/v',
			gameVersion: '3.8.4.9',
			slots: [{ classId: 'cra', level: '200', stuff: '' }],
			achievements: ['succes']
		};
		expect(parseStoredDraft(serializeDraft(state), classes)).toMatchObject({
			encounterId: 'donjon',
			description: 'Texte',
			turns: 15,
			minutes: 7,
			seconds: 30,
			slots: [{ classId: 'cra', level: '200', stuff: '' }],
			achievements: ['succes']
		});
	});
});

it('efface les anciens brouillons, expire et isole les sessions sur un navigateur partagé', async () => {
	const { syncDraftOwner, draftKey, readOwnedDraft } = await import('../../src/lib/publicationDraft.js');
	const rows = new Map<string, string>();
	const store = {
		get length() {
			return rows.size;
		},
		key: (i: number) => Array.from(rows.keys())[i],
		getItem: (k: string) => rows.get(k) ?? null,
		setItem: (k: string, v: string) => rows.set(k, v),
		removeItem: (k: string) => rows.delete(k)
	} as unknown as Storage;
	rows.set('dofight-draft', 'ancien');
	syncDraftOwner(store, 'a');
	expect(rows.has('dofight-draft')).toBe(false);
	rows.set(draftKey('a'), JSON.stringify({ payload: 'privé', expires: Date.now() + 60000 }));
	expect(readOwnedDraft(store, 'a')).toBe('privé');
	syncDraftOwner(store, 'b');
	expect(readOwnedDraft(store, 'a')).toBeNull();
	expect(readOwnedDraft(store, 'b')).toBeNull();
	rows.set(draftKey('b'), JSON.stringify({ payload: 'expiré', expires: Date.now() - 1 }));
	expect(readOwnedDraft(store, 'b')).toBeNull();
	rows.set(draftKey('b'), 'texte');
	syncDraftOwner(store, '');
	expect(rows.has(draftKey('b'))).toBe(false);
});
