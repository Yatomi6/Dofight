import { error, redirect } from '@sveltejs/kit';

export type StaffRole = 'admin' | 'moderator';

export async function isAdmin(locals: App.Locals) {
	return (await getStaffRole(locals)) === 'admin';
}

export async function getStaffRole(locals: App.Locals): Promise<StaffRole | null> {
	const user = await locals.getUser();
	if (!locals.supabase || !user) return null;
	const { data, error: failure } = await locals.supabase.rpc('current_staff_role');
	if (failure) return null;
	return data === 'admin' || data === 'moderator' ? data : null;
}

export async function isModerator(locals: App.Locals) {
	return (await getStaffRole(locals)) !== null;
}

export async function requireAdmin(locals: App.Locals) {
	if (!locals.supabase || !(await locals.getUser())) redirect(303, '/connexion');
	if (!(await isAdmin(locals))) error(403, 'Accès réservé à l’administration.');
	return locals.supabase;
}

export async function requireStaff(locals: App.Locals) {
	if (!locals.supabase || !(await locals.getUser())) redirect(303, '/connexion');
	const role = await getStaffRole(locals);
	if (!role) error(403, 'Accès réservé à la modération.');
	return { supabase: locals.supabase, role };
}

export async function requireModerator(locals: App.Locals) {
	const { supabase } = await requireStaff(locals);
	return supabase;
}
