import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	const user = await locals.getUser();
	return { authAvailable: Boolean(locals.supabase), user: user ? { id: user.id } : null };
};
