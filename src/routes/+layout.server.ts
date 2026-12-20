import { countUnreadNotifications } from '#lib/server/follows.js';
import { siteUrl } from '#lib/server/site.js';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	const user = await locals.getUser();
	const unreadNotifications = user && locals.supabase ? await countUnreadNotifications(locals.supabase, user.id) : 0;
	return { authAvailable: Boolean(locals.supabase), user: user ? { id: user.id } : null, unreadNotifications, siteUrl };
};
