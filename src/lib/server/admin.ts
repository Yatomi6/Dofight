import { error, redirect } from '@sveltejs/kit';

export type StaffRole = 'admin' | 'moderator';

export async function isAdmin(locals: App.Locals) {
	const user = await locals.getUser();
	if (!locals.supabase || !user) return false;
	const { data, error: failure } = await locals.supabase.from('admin_users').select('id').eq('id', user.id).maybeSingle();
	return !failure && Boolean(data);
}

export async function getStaffRole(locals: App.Locals): Promise<StaffRole | null> {
	const user = await locals.getUser();
	if (!locals.supabase || !user) return null;
	const [adminResult, moderatorResult] = await Promise.all([locals.supabase.from('admin_users').select('id').eq('id', user.id).maybeSingle(), locals.supabase.from('moderator_users').select('id').eq('id', user.id).maybeSingle()]);
	if (adminResult.error && moderatorResult.error) return null;
	if (adminResult.data) return 'admin';
	if (moderatorResult.data) return 'moderator';
	return null;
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
