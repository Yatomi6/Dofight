import { z } from 'zod';

export const siteModes = ['normal', 'read_only', 'full'] as const;
export type SiteMode = (typeof siteModes)[number];

export type SiteSettings = {
	message: string;
	mode: SiteMode;
	suspendSignups: boolean;
	suspendPublications: boolean;
	suspendScreenshots: boolean;
	suspendAds: boolean;
};

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
	message: '',
	mode: 'normal',
	suspendSignups: false,
	suspendPublications: false,
	suspendScreenshots: false,
	suspendAds: false
};

export const SITE_SETTINGS_SELECT = 'global_message,maintenance_mode,suspend_signups,suspend_publications,suspend_screenshots,suspend_ads';

const rowSchema = z.object({
	global_message: z.string().nullable().optional(),
	maintenance_mode: z.enum(siteModes).catch('normal'),
	suspend_signups: z.boolean().nullable().optional(),
	suspend_publications: z.boolean().nullable().optional(),
	suspend_screenshots: z.boolean().nullable().optional(),
	suspend_ads: z.boolean().nullable().optional()
});

export function siteSettingsFromRow(row: unknown): SiteSettings {
	const parsed = rowSchema.safeParse(row);
	if (!parsed.success) return DEFAULT_SITE_SETTINGS;
	const data = parsed.data;
	return {
		message: (data.global_message ?? '').trim().slice(0, 500),
		mode: data.maintenance_mode,
		suspendSignups: Boolean(data.suspend_signups),
		suspendPublications: Boolean(data.suspend_publications),
		suspendScreenshots: Boolean(data.suspend_screenshots),
		suspendAds: Boolean(data.suspend_ads)
	};
}

export async function loadSiteSettings(supabase: App.Locals['supabase']): Promise<SiteSettings> {
	if (!supabase) return DEFAULT_SITE_SETTINGS;
	try {
		const { data, error } = await supabase.from('site_settings').select(SITE_SETTINGS_SELECT).eq('id', true).maybeSingle();
		if (error || !data) return DEFAULT_SITE_SETTINGS;
		return siteSettingsFromRow(data);
	} catch {
		return DEFAULT_SITE_SETTINGS;
	}
}

export const READ_ONLY_MESSAGE = 'Le site est temporairement en lecture seule. Réessaie plus tard.';
export const PUBLICATIONS_SUSPENDED_MESSAGE = 'Les publications sont temporairement suspendues. Réessaie plus tard.';
export const SCREENSHOTS_SUSPENDED_MESSAGE = 'Les captures d’écran sont temporairement suspendues. Réessaie plus tard.';
export const SIGNUPS_SUSPENDED_MESSAGE = 'Les inscriptions sont temporairement suspendues. Réessaie plus tard.';
export const MAINTENANCE_MESSAGE = 'Le site est temporairement en maintenance. Réessaie dans quelques instants.';

export function maintenancePageMessage(settings: SiteSettings): string {
	return settings.message || MAINTENANCE_MESSAGE;
}

export function siteMessages(settings: SiteSettings, includeAds = false): string[] {
	const messages: string[] = [];
	if (settings.message) messages.push(settings.message);
	if (settings.mode === 'read_only') messages.push(READ_ONLY_MESSAGE);
	if (settings.suspendSignups) messages.push(SIGNUPS_SUSPENDED_MESSAGE);
	if (settings.suspendPublications) messages.push(PUBLICATIONS_SUSPENDED_MESSAGE);
	if (settings.suspendScreenshots) messages.push(SCREENSHOTS_SUSPENDED_MESSAGE);
	if (includeAds && settings.suspendAds) messages.push('Les annonces sont temporairement suspendues.');
	return messages;
}

// Message lisible associé aux codes d'erreur SQL de restriction.
export function writeBlockMessageFromError(message: string | null | undefined): string | null {
	const code = (message ?? '').toUpperCase();
	if (code.includes('SERVICE_READ_ONLY')) return READ_ONLY_MESSAGE;
	if (code.includes('SERVICE_MAINTENANCE')) return MAINTENANCE_MESSAGE;
	if (code.includes('SIGNUPS_SUSPENDED')) return SIGNUPS_SUSPENDED_MESSAGE;
	if (code.includes('PUBLICATIONS_SUSPENDED')) return PUBLICATIONS_SUSPENDED_MESSAGE;
	if (code.includes('SCREENSHOTS_SUSPENDED')) return SCREENSHOTS_SUSPENDED_MESSAGE;
	return null;
}

export function scopeBlockMessage(settings: SiteSettings | undefined, scope: 'signups' | 'publications' | 'screenshots'): string | null {
	if (!settings) return null;
	if (settings.mode === 'full' || settings.mode === 'read_only') return settings.mode === 'full' ? MAINTENANCE_MESSAGE : READ_ONLY_MESSAGE;
	if (scope === 'signups' && settings.suspendSignups) return SIGNUPS_SUSPENDED_MESSAGE;
	if (scope === 'publications' && settings.suspendPublications) return PUBLICATIONS_SUSPENDED_MESSAGE;
	if (scope === 'screenshots' && settings.suspendScreenshots) return SCREENSHOTS_SUSPENDED_MESSAGE;
	return null;
}

export function isAssetPath(pathname: string): boolean {
	return pathname.startsWith('/_app/') || pathname === '/favicon.ico' || pathname === '/favicon.svg' || pathname === '/maintenance.css' || pathname.startsWith('/.well-known/');
}

export function isFullMaintenanceBlocked(settings: SiteSettings, pathname: string, isAdminUser: boolean): boolean {
	if (settings.mode !== 'full') return false;
	if (pathname === '/api/health' || isAssetPath(pathname)) return false;
	// La connexion reste ouverte pour que l’administrateur puisse se reconnecter et rétablir le service.
	if (pathname === '/connexion' || pathname.startsWith('/auth/')) return false;
	if (isAdminUser && (pathname === '/administration' || pathname.startsWith('/administration/'))) return false;
	return true;
}

export function escapeHtml(value: string): string {
	return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// Page HTML autonome renvoyée en 503 (maintenance complète ou écriture bloquée).
// Aucun script ; seule la feuille de style statique /maintenance.css est chargée.
export function renderRestrictionPage(title: string, message: string): string {
	return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(title)} — Dofight</title>
<link rel="stylesheet" href="/maintenance.css">
</head>
<body>
<main class="maintenance-card">
<p class="maintenance-brand">Dofight<span>.</span></p>
<h1>${escapeHtml(title)}</h1>
<p>${escapeHtml(message)}</p>
<p class="maintenance-actions"><a href="/">Réessayer</a><a href="/combats">Voir les combats</a></p>
</main>
</body>
</html>
`;
}

export function needsAdminCheckForRequest(settings: SiteSettings, method: string, pathname: string): boolean {
	const write = method.toUpperCase() !== 'GET' && method.toUpperCase() !== 'HEAD' && method.toUpperCase() !== 'OPTIONS';
	if (settings.mode === 'full' && (pathname === '/administration' || pathname.startsWith('/administration/'))) return true;
	if (settings.mode === 'read_only' && write && pathname.startsWith('/administration')) return true;
	if (settings.mode !== 'read_only' && write && settings.suspendPublications && (pathname === '/publier' || pathname.startsWith('/compte/combats/'))) return true;
	return false;
}

export function writeBlockMessageForRequest(input: { settings: SiteSettings; method: string; pathname: string; search?: URLSearchParams; isAdminUser: boolean }): string | null {
	const { settings, pathname, isAdminUser } = input;
	const method = input.method.toUpperCase();
	const isWrite = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS';
	if (!isWrite || isAdminUser) return null;
	const isAuthPath = pathname === '/connexion' || pathname.startsWith('/auth/');
	if (settings.mode === 'read_only') {
		if (isAuthPath || (pathname === '/compte' && Boolean(input.search?.has('/logout')))) return null;
		return READ_ONLY_MESSAGE;
	}
	if (settings.suspendPublications && (pathname === '/publier' || pathname.startsWith('/compte/combats/'))) return PUBLICATIONS_SUSPENDED_MESSAGE;
	return null;
}
