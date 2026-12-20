import { describe, expect, it } from 'vitest';
import { adsTxtContent, adsenseCmpCertified, adsenseEntryFromEnv, filterAdsenseForCmp, isAllowedSupportFrameUrl, isAllowedSupportImageUrl, parseSupportEntries, supportEntryFormat, supportEntryFormSchema, supportHost, validAdsenseClient } from '../../src/lib/support.js';

describe('contenus de la page Soutenir', () => {
	it('valide un lien de soutien, impose https et refuse les URL invalides', () => {
		const link = supportEntryFormSchema.parse({
			kind: 'link',
			title: '  Cagnotte Dofight  ',
			description: 'Aide le site.',
			url: ' https://exemple.fr/cagnotte ',
			active: 'on',
			sortOrder: '2'
		});
		expect(link).toMatchObject({
			kind: 'link',
			title: 'Cagnotte Dofight',
			url: 'https://exemple.fr/cagnotte',
			active: true,
			sortOrder: 2
		});
		expect(supportEntryFormSchema.parse({ kind: 'link', title: 'Lien', url: 'https://exemple.fr' })).toMatchObject({
			active: false,
			sortOrder: 0,
			description: ''
		});
		expect(supportEntryFormSchema.safeParse({ kind: 'link', title: 'Lien', url: 'javascript:alert(1)' }).success).toBe(false);
		expect(supportEntryFormSchema.safeParse({ kind: 'link', title: 'Lien', url: 'http://exemple.fr/cagnotte' }).success).toBe(false);
		expect(supportEntryFormSchema.safeParse({ kind: 'link', title: 'Lien', url: 'ftp://exemple.fr' }).success).toBe(false);
		expect(supportEntryFormSchema.safeParse({ kind: 'link', title: '   ', url: 'https://exemple.fr' }).success).toBe(false);
		expect(
			supportEntryFormSchema.safeParse({
				kind: 'link',
				title: 'Lien',
				url: 'https://exemple.fr',
				embedUrl: 'https://pub.test'
			}).success
		).toBe(false);
		expect(supportEntryFormSchema.safeParse({ kind: 'link', title: 'x'.repeat(121), url: 'https://exemple.fr' }).success).toBe(false);
		expect(
			supportEntryFormSchema.safeParse({
				kind: 'link',
				title: 'Lien',
				description: 'x'.repeat(501),
				url: 'https://exemple.fr'
			}).success
		).toBe(false);
	});

	it('valide une publicité iframe, bannière ou AdSense sans mélanger les formats', () => {
		const iframe = supportEntryFormSchema.parse({
			kind: 'ad',
			title: 'Réseau pub',
			embedUrl: 'https://googleads.g.doubleclick.net/slot',
			active: 'on'
		});
		expect(iframe).toMatchObject({ kind: 'ad', embedUrl: 'https://googleads.g.doubleclick.net/slot', url: '', imageUrl: '' });
		expect(
			supportEntryFormSchema.safeParse({
				kind: 'ad',
				title: 'Réseau pub',
				embedUrl: 'https://googleads.g.doubleclick.net/slot',
				url: 'https://exemple.fr'
			}).success
		).toBe(false);
		expect(supportEntryFormSchema.safeParse({ kind: 'ad', title: 'Réseau pub', embedUrl: 'http://googleads.g.doubleclick.net/slot' }).success).toBe(false);
		expect(supportEntryFormSchema.safeParse({ kind: 'ad', title: 'Réseau pub', embedUrl: 'https://pub.exemple.fr/slot' }).success).toBe(false);
		expect(supportEntryFormSchema.safeParse({ kind: 'ad', title: 'Réseau pub', embedUrl: 'javascript:alert(1)' }).success).toBe(false);
		const banner = supportEntryFormSchema.parse({
			kind: 'ad',
			title: 'Partenaire',
			url: 'https://partenaire.fr',
			imageUrl: 'https://tpc.googlesyndication.com/pub.png',
			active: 'on',
			sortOrder: '-1'
		});
		expect(banner).toMatchObject({
			kind: 'ad',
			url: 'https://partenaire.fr',
			imageUrl: 'https://tpc.googlesyndication.com/pub.png',
			embedUrl: ''
		});
		expect(supportEntryFormSchema.safeParse({ kind: 'ad', title: 'Partenaire', url: 'https://partenaire.fr' }).success).toBe(false);
		expect(supportEntryFormSchema.safeParse({ kind: 'ad', title: 'Partenaire', imageUrl: 'https://tpc.googlesyndication.com/pub.png' }).success).toBe(false);
		expect(
			supportEntryFormSchema.safeParse({
				kind: 'ad',
				title: 'Partenaire',
				url: 'http://partenaire.fr',
				imageUrl: 'https://tpc.googlesyndication.com/pub.png'
			}).success
		).toBe(false);
		expect(
			supportEntryFormSchema.safeParse({
				kind: 'ad',
				title: 'Partenaire',
				imageUrl: 'http://tpc.googlesyndication.com/pub.png',
				url: 'https://partenaire.fr'
			}).success
		).toBe(false);
		const adsense = supportEntryFormSchema.parse({
			kind: 'ad',
			title: 'Google AdSense',
			adsenseClient: ' ca-pub-1234567890123456 ',
			adsenseSlot: '1234567890',
			active: 'on'
		});
		expect(adsense).toMatchObject({ kind: 'ad', adsenseClient: 'ca-pub-1234567890123456', adsenseSlot: '1234567890' });
		expect(
			supportEntryFormSchema.safeParse({
				kind: 'ad',
				title: 'Google AdSense',
				adsenseClient: 'ca-pub-123',
				adsenseSlot: '1234567890'
			}).success
		).toBe(false);
		expect(
			supportEntryFormSchema.safeParse({
				kind: 'ad',
				title: 'Google AdSense',
				adsenseClient: 'ca-pub-1234567890123456',
				adsenseSlot: 'abc'
			}).success
		).toBe(false);
		expect(
			supportEntryFormSchema.safeParse({
				kind: 'ad',
				title: 'Google AdSense',
				adsenseClient: 'ca-pub-1234567890123456',
				adsenseSlot: '1234567890',
				url: 'https://exemple.fr'
			}).success
		).toBe(false);
		expect(
			supportEntryFormSchema.safeParse({
				kind: 'ad',
				title: 'Google AdSense',
				adsenseClient: 'ca-pub-1234567890123456'
			}).success
		).toBe(false);
	});

	it('construit un emplacement AdSense depuis les variables d’environnement', () => {
		const entry = adsenseEntryFromEnv(' ca-pub-1234567890123456 ', ' 1234567890 ');
		expect(entry).toMatchObject({
			id: 'env-adsense',
			kind: 'ad',
			title: 'Google AdSense',
			description: '',
			active: true,
			url: null,
			imageUrl: null,
			embedUrl: null,
			adsenseClient: 'ca-pub-1234567890123456',
			adsenseSlot: '1234567890'
		});
		expect(adsenseEntryFromEnv('', '')).toBeNull();
		expect(adsenseEntryFromEnv(undefined, undefined)).toBeNull();
		expect(adsenseEntryFromEnv('ca-pub-123', '1234567890')).toBeNull();
		expect(adsenseEntryFromEnv('ca-pub-1234567890123456', 'abc')).toBeNull();
		expect(adsenseEntryFromEnv('ca-pub-1234567890123456', '')).toBeNull();
	});

	it('applique la liste blanche des hôtes publicitaires et construit ads.txt', () => {
		expect(isAllowedSupportFrameUrl('https://googleads.g.doubleclick.net/emplacement')).toBe(true);
		expect(isAllowedSupportFrameUrl('https://pub.exemple.fr/emplacement')).toBe(false);
		expect(isAllowedSupportFrameUrl('http://googleads.g.doubleclick.net/emplacement')).toBe(false);
		expect(isAllowedSupportImageUrl('https://api.dofindex.com/images/items/2x/84013.png')).toBe(true);
		expect(isAllowedSupportImageUrl('https://abc.supabase.co/storage/v1/object/public/pub.png')).toBe(true);
		expect(isAllowedSupportImageUrl('https://partenaire.fr/pub.png')).toBe(false);
		expect(validAdsenseClient(' ca-pub-1234567890123456 ')).toBe('ca-pub-1234567890123456');
		expect(validAdsenseClient('ca-pub-123')).toBeNull();
		expect(validAdsenseClient(null)).toBeNull();
		expect(adsenseCmpCertified('true')).toBe(true);
		expect(adsenseCmpCertified(' TRUE ')).toBe(true);
		expect(adsenseCmpCertified('')).toBe(false);
		expect(adsenseCmpCertified(undefined)).toBe(false);
		expect(adsenseCmpCertified('false')).toBe(false);
		const ads = [
			{ adsenseClient: 'ca-pub-1234567890123456', adsenseSlot: '1234567890' },
			{ adsenseClient: null, adsenseSlot: null }
		];
		expect(filterAdsenseForCmp(ads, true)).toEqual(ads);
		expect(filterAdsenseForCmp(ads, false)).toEqual([{ adsenseClient: null, adsenseSlot: null }]);
		expect(adsTxtContent([])).toBe('# Aucun éditeur Google AdSense actif.\n');
		expect(adsTxtContent(['ca-pub-1234567890123456', 'ca-pub-1234567890123456', 'ca-pub-invalide'])).toBe('google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\n');
		expect(adsTxtContent([null, 'ca-pub-1234567890123456', 'ca-pub-6543210987654321'])).toBe('google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\ngoogle.com, pub-6543210987654321, DIRECT, f08c47fec0942fa0\n');
	});

	it('convertit les lignes et extrait le domaine affiché', () => {
		const entries = parseSupportEntries([
			{
				id: 'id-1',
				kind: 'link',
				title: 'Cagnotte',
				description: '',
				url: 'https://www.paypal.me/dofight',
				image_url: null,
				embed_url: null,
				adsense_client: null,
				adsense_slot: null,
				active: true,
				sort_order: 1,
				created_at: '2026-01-01T00:00:00.000Z',
				updated_at: '2026-01-01T00:00:00.000Z'
			},
			{
				id: 'id-2',
				kind: 'ad',
				title: 'AdSense',
				description: '',
				url: null,
				image_url: null,
				embed_url: null,
				adsense_client: 'ca-pub-1234567890123456',
				adsense_slot: '1234567890',
				active: true,
				sort_order: 2,
				created_at: '2026-01-01T00:00:00.000Z',
				updated_at: '2026-01-01T00:00:00.000Z'
			}
		]);
		expect(entries[0]).toMatchObject({
			id: 'id-1',
			kind: 'link',
			imageUrl: null,
			embedUrl: null,
			adsenseClient: null,
			adsenseSlot: null,
			sortOrder: 1
		});
		expect(entries[1]).toMatchObject({ adsenseClient: 'ca-pub-1234567890123456', adsenseSlot: '1234567890' });
		expect(supportEntryFormat(entries[0])).toBe('link');
		expect(supportEntryFormat(entries[1])).toBe('adsense');
		expect(supportEntryFormat({ kind: 'ad', embedUrl: 'https://googleads.g.doubleclick.net/slot', adsenseClient: null })).toBe('iframe');
		expect(supportEntryFormat({ kind: 'ad', embedUrl: null, adsenseClient: null })).toBe('banner');
		expect(supportHost('https://www.paypal.me/dofight')).toBe('paypal.me');
		expect(supportHost('pas-une-url')).toBe('');
		expect(() => parseSupportEntries([{ id: 'x', kind: 'autre' }])).toThrow();
	});
});
