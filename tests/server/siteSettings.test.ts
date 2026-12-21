import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_SITE_SETTINGS, isFullMaintenanceBlocked, loadSiteSettings, maintenancePageMessage, needsAdminCheckForRequest, scopeBlockMessage, siteMessages, siteSettingsFromRow, writeBlockMessageForRequest, writeBlockMessageFromError } from '../../src/lib/server/siteSettings.js';

describe('réglages du site et modes de maintenance', () => {
	it('normalise une ligne ou retombe sur les réglages par défaut', () => {
		expect(siteSettingsFromRow(null)).toEqual(DEFAULT_SITE_SETTINGS);
		expect(siteSettingsFromRow('invalide')).toEqual(DEFAULT_SITE_SETTINGS);
		expect(
			siteSettingsFromRow({
				global_message: '  Maintenance prévue à 20 h  ',
				maintenance_mode: 'read_only',
				suspend_signups: true,
				suspend_publications: true,
				suspend_screenshots: null,
				suspend_ads: true
			})
		).toEqual({
			message: 'Maintenance prévue à 20 h',
			mode: 'read_only',
			suspendSignups: true,
			suspendPublications: true,
			suspendScreenshots: false,
			suspendAds: true
		});
		expect(siteSettingsFromRow({ maintenance_mode: 'inconnu' }).mode).toBe('normal');
	});

	it('charge les réglages sans base, avec succès ou en repli sur une erreur', async () => {
		expect(await loadSiteSettings(null)).toEqual(DEFAULT_SITE_SETTINGS);
		const maybeSingle = vi.fn(async () => ({
			data: { global_message: 'Bonjour', maintenance_mode: 'full', suspend_signups: false, suspend_publications: false, suspend_screenshots: false, suspend_ads: false },
			error: null
		}));
		const query = { select: vi.fn(() => query), eq: vi.fn(() => query), maybeSingle };
		const ok = await loadSiteSettings({ from: vi.fn(() => query) } as never);
		expect(ok).toMatchObject({ message: 'Bonjour', mode: 'full' });
		expect(query.select).toHaveBeenCalledWith('global_message,maintenance_mode,suspend_signups,suspend_publications,suspend_screenshots,suspend_ads');
		expect(query.eq).toHaveBeenCalledWith('id', true);
		const failing = {
			select: () => failing,
			eq: () => failing,
			maybeSingle: async () => ({ data: null, error: { message: 'boom' } })
		};
		expect(await loadSiteSettings({ from: vi.fn(() => failing) } as never)).toEqual(DEFAULT_SITE_SETTINGS);
		const throwing = {
			from: vi.fn(() => {
				throw new Error('boom');
			})
		};
		expect(await loadSiteSettings(throwing as never)).toEqual(DEFAULT_SITE_SETTINGS);
	});

	it('construit les messages publics et traduit les codes SQL', () => {
		const settings = { message: 'Annonce', mode: 'read_only', suspendSignups: true, suspendPublications: true, suspendScreenshots: true, suspendAds: true } as const;
		expect(siteMessages(settings)).toEqual(['Annonce', 'Le site est temporairement en lecture seule. Réessaie plus tard.', 'Les inscriptions sont temporairement suspendues. Réessaie plus tard.', 'Les publications sont temporairement suspendues. Réessaie plus tard.', 'Les captures d’écran sont temporairement suspendues. Réessaie plus tard.']);
		expect(siteMessages(settings, true)).toContain('Les annonces sont temporairement suspendues.');
		expect(siteMessages({ ...DEFAULT_SITE_SETTINGS, mode: 'full' })).toEqual(['Maintenance complète en cours : seul l’accès administrateur est ouvert.']);
		expect(siteMessages({ ...DEFAULT_SITE_SETTINGS, suspendAds: true })).toEqual([]);
		expect(maintenancePageMessage({ ...DEFAULT_SITE_SETTINGS, mode: 'full' })).toBe('Le site est temporairement en maintenance. Réessaie dans quelques instants.');
		expect(maintenancePageMessage({ ...DEFAULT_SITE_SETTINGS, mode: 'full', message: 'Retour à 22 h' })).toBe('Retour à 22 h');
		expect(writeBlockMessageFromError('SERVICE_READ_ONLY')).toContain('lecture seule');
		expect(writeBlockMessageFromError('PUBLICATIONS_SUSPENDED')).toContain('publications');
		expect(writeBlockMessageFromError('SCREENSHOTS_SUSPENDED')).toContain('captures');
		expect(writeBlockMessageFromError('SIGNUPS_SUSPENDED')).toContain('inscriptions');
		expect(writeBlockMessageFromError('SERVICE_MAINTENANCE')).toContain('maintenance');
		expect(writeBlockMessageFromError('autre erreur')).toBeNull();
	});

	it('bloque les routes et écritures selon le mode, sauf administrateurs et exceptions', () => {
		const base = DEFAULT_SITE_SETTINGS;
		expect(isFullMaintenanceBlocked({ ...base, mode: 'full' }, '/combats', false)).toBe(true);
		expect(isFullMaintenanceBlocked({ ...base, mode: 'full' }, '/combats', true)).toBe(true);
		expect(isFullMaintenanceBlocked({ ...base, mode: 'full' }, '/administration', false)).toBe(true);
		expect(isFullMaintenanceBlocked({ ...base, mode: 'full' }, '/administration', true)).toBe(false);
		expect(isFullMaintenanceBlocked({ ...base, mode: 'full' }, '/api/health', false)).toBe(false);
		expect(isFullMaintenanceBlocked({ ...base, mode: 'full' }, '/_app/immutable/app.js', false)).toBe(false);
		expect(isFullMaintenanceBlocked({ ...base, mode: 'full' }, '/maintenance.css', false)).toBe(false);
		expect(isFullMaintenanceBlocked({ ...base, mode: 'full' }, '/connexion', false)).toBe(false);
		expect(isFullMaintenanceBlocked({ ...base, mode: 'full' }, '/auth/callback', false)).toBe(false);
		expect(isFullMaintenanceBlocked({ ...base, mode: 'read_only' }, '/combats', false)).toBe(false);
		expect(needsAdminCheckForRequest({ ...base, mode: 'full' }, 'GET', '/administration')).toBe(true);
		expect(needsAdminCheckForRequest({ ...base, mode: 'read_only' }, 'POST', '/administration')).toBe(true);
		expect(needsAdminCheckForRequest({ ...base, mode: 'read_only' }, 'POST', '/publier')).toBe(true);
		expect(needsAdminCheckForRequest({ ...base, mode: 'read_only' }, 'GET', '/publier')).toBe(false);
		expect(needsAdminCheckForRequest({ ...base, mode: 'read_only' }, 'POST', '/connexion')).toBe(false);
		expect(needsAdminCheckForRequest({ ...base, mode: 'read_only' }, 'POST', '/compte', new URLSearchParams('/logout'))).toBe(false);
		expect(needsAdminCheckForRequest({ ...base, suspendPublications: true }, 'POST', '/publier')).toBe(true);
		expect(needsAdminCheckForRequest({ ...base, suspendPublications: true }, 'POST', '/compte/combats/abc')).toBe(true);

		const readOnly = { ...base, mode: 'read_only' } as const;
		expect(writeBlockMessageForRequest({ settings: readOnly, method: 'POST', pathname: '/publier', isAdminUser: false })).toContain('lecture seule');
		expect(writeBlockMessageForRequest({ settings: readOnly, method: 'GET', pathname: '/combats', isAdminUser: false })).toBeNull();
		expect(writeBlockMessageForRequest({ settings: readOnly, method: 'POST', pathname: '/connexion', isAdminUser: false })).toBeNull();
		expect(writeBlockMessageForRequest({ settings: readOnly, method: 'POST', pathname: '/auth/callback', isAdminUser: false })).toBeNull();
		expect(writeBlockMessageForRequest({ settings: readOnly, method: 'POST', pathname: '/compte', search: new URLSearchParams('/logout'), isAdminUser: false })).toBeNull();
		expect(writeBlockMessageForRequest({ settings: readOnly, method: 'POST', pathname: '/compte', isAdminUser: false })).toContain('lecture seule');
		expect(writeBlockMessageForRequest({ settings: readOnly, method: 'POST', pathname: '/administration', isAdminUser: true })).toBeNull();
		expect(writeBlockMessageForRequest({ settings: readOnly, method: 'POST', pathname: '/publier', isAdminUser: true })).toBeNull();

		const pubs = { ...base, suspendPublications: true } as const;
		expect(scopeBlockMessage(pubs, 'publications')).toContain('publications');
		expect(scopeBlockMessage(pubs, 'screenshots')).toBeNull();
		expect(scopeBlockMessage(undefined, 'publications')).toBeNull();
		expect(scopeBlockMessage(readOnly, 'screenshots')).toContain('lecture seule');
		expect(writeBlockMessageForRequest({ settings: pubs, method: 'POST', pathname: '/publier', isAdminUser: false })).toContain('publications');
		expect(writeBlockMessageForRequest({ settings: pubs, method: 'POST', pathname: '/publier', isAdminUser: true })).toBeNull();
		expect(writeBlockMessageForRequest({ settings: pubs, method: 'GET', pathname: '/publier', isAdminUser: false })).toBeNull();
	});
});
