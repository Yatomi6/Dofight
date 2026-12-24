import { ADSENSE_CLIENT } from '$app/env/private';
import { TERMS_VERSION } from '#lib/legal.js';
import { countUnreadNotifications } from '#lib/server/follows.js';
import { isAdmin } from '#lib/server/admin.js';
import { siteUrl } from '#lib/server/site.js';
import { loadSiteSettings, siteMessages } from '#lib/server/siteSettings.js';
import { validAdsenseClient } from '#lib/support.js';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals, url }) => {
	const user = await locals.getUser();
	const unreadNotifications = user && locals.supabase ? await countUnreadNotifications(locals.supabase, user.id) : 0;
	const termsResult = user && locals.supabase ? await locals.supabase.from('terms_acceptances').select('version').eq('user_id', user.id).maybeSingle() : { data: null, error: null };
	const acceptedVersion = termsResult.error ? TERMS_VERSION : ((termsResult.data as { version?: string | null } | null)?.version ?? '');
	const siteSettings = locals.siteSettings ?? (await loadSiteSettings(locals.supabase));
	const admin = user ? await isAdmin(locals) : false;
	return {
		authAvailable: Boolean(locals.supabase),
		user: user ? { id: user.id } : null,
		admin,
		unreadNotifications,
		termsVersion: TERMS_VERSION,
		termsOutdated: Boolean(user && !termsResult.error && acceptedVersion !== TERMS_VERSION),
		siteUrl,
		adsenseClient: validAdsenseClient(ADSENSE_CLIENT),
		siteSettings,
		siteNotices: siteMessages(siteSettings, url.pathname === '/soutenir')
	};
};
