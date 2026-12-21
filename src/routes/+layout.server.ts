import { ADSENSE_CLIENT } from '$app/env/private';
import { countUnreadNotifications } from '#lib/server/follows.js';
import { siteUrl } from '#lib/server/site.js';
import { loadSiteSettings, siteMessages } from '#lib/server/siteSettings.js';
import { validAdsenseClient } from '#lib/support.js';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals, url }) => {
	const user = await locals.getUser();
	const unreadNotifications = user && locals.supabase ? await countUnreadNotifications(locals.supabase, user.id) : 0;
	const siteSettings = locals.siteSettings ?? (await loadSiteSettings(locals.supabase));
	return {
		authAvailable: Boolean(locals.supabase),
		user: user ? { id: user.id } : null,
		unreadNotifications,
		siteUrl,
		adsenseClient: validAdsenseClient(ADSENSE_CLIENT),
		siteSettings,
		siteNotices: siteMessages(siteSettings, url.pathname === '/soutenir')
	};
};
