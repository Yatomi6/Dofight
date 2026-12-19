import { describe, expect, it } from 'vitest';
import { parseSupportEntries, supportEntryFormSchema, supportHost } from '../../src/lib/support.js';

describe('contenus de la page Soutenir', () => {
	it('valide un lien de soutien et refuse les URL invalides', () => {
		const link = supportEntryFormSchema.parse({
			kind: 'link', title: '  Cagnotte Dofight  ', description: 'Aide le site.', url: ' https://exemple.fr/cagnotte ', active: 'on', sortOrder: '2'
		});
		expect(link).toMatchObject({ kind: 'link', title: 'Cagnotte Dofight', url: 'https://exemple.fr/cagnotte', active: true, sortOrder: 2 });
		expect(supportEntryFormSchema.parse({ kind: 'link', title: 'Lien', url: 'https://exemple.fr' })).toMatchObject({ active: false, sortOrder: 0, description: '' });
		expect(supportEntryFormSchema.safeParse({ kind: 'link', title: 'Lien', url: 'javascript:alert(1)' }).success).toBe(false);
		expect(supportEntryFormSchema.safeParse({ kind: 'link', title: 'Lien', url: 'ftp://exemple.fr' }).success).toBe(false);
		expect(supportEntryFormSchema.safeParse({ kind: 'link', title: '   ', url: 'https://exemple.fr' }).success).toBe(false);
		expect(supportEntryFormSchema.safeParse({ kind: 'link', title: 'Lien', url: 'https://exemple.fr', embedUrl: 'https://pub.test' }).success).toBe(false);
		expect(supportEntryFormSchema.safeParse({ kind: 'link', title: 'x'.repeat(121), url: 'https://exemple.fr' }).success).toBe(false);
		expect(supportEntryFormSchema.safeParse({ kind: 'link', title: 'Lien', description: 'x'.repeat(501), url: 'https://exemple.fr' }).success).toBe(false);
	});

	it('valide une publicité iframe ou bannière sans mélanger les deux formats', () => {
		const iframe = supportEntryFormSchema.parse({ kind: 'ad', title: 'Réseau pub', embedUrl: 'https://pub.exemple.fr/slot', active: 'on' });
		expect(iframe).toMatchObject({ kind: 'ad', embedUrl: 'https://pub.exemple.fr/slot', url: '', imageUrl: '' });
		expect(supportEntryFormSchema.safeParse({ kind: 'ad', title: 'Réseau pub', embedUrl: 'https://pub.exemple.fr/slot', url: 'https://exemple.fr' }).success).toBe(false);
		expect(supportEntryFormSchema.safeParse({ kind: 'ad', title: 'Réseau pub', embedUrl: 'javascript:alert(1)' }).success).toBe(false);
		const banner = supportEntryFormSchema.parse({
			kind: 'ad', title: 'Partenaire', url: 'https://partenaire.fr', imageUrl: 'https://partenaire.fr/pub.png', active: 'on', sortOrder: '-1'
		});
		expect(banner).toMatchObject({ kind: 'ad', url: 'https://partenaire.fr', imageUrl: 'https://partenaire.fr/pub.png', embedUrl: '' });
		expect(supportEntryFormSchema.safeParse({ kind: 'ad', title: 'Partenaire', url: 'https://partenaire.fr' }).success).toBe(false);
		expect(supportEntryFormSchema.safeParse({ kind: 'ad', title: 'Partenaire', imageUrl: 'https://partenaire.fr/pub.png' }).success).toBe(false);
	});

	it('convertit les lignes et extrait le domaine affiché', () => {
		const entries = parseSupportEntries([{
			id: 'id-1', kind: 'link', title: 'Cagnotte', description: '', url: 'https://www.paypal.me/dofight',
			image_url: null, embed_url: null, active: true, sort_order: 1, created_at: '2026-01-01T00:00:00.000Z', updated_at: '2026-01-01T00:00:00.000Z'
		}]);
		expect(entries[0]).toMatchObject({ id: 'id-1', kind: 'link', imageUrl: null, embedUrl: null, sortOrder: 1 });
		expect(supportHost('https://www.paypal.me/dofight')).toBe('paypal.me');
		expect(supportHost('pas-une-url')).toBe('');
		expect(() => parseSupportEntries([{ id: 'x', kind: 'autre' }])).toThrow();
	});
});
