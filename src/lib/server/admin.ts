import { error, redirect } from '@sveltejs/kit';

export async function isAdmin(locals: App.Locals) {
	const user = await locals.getUser();
	if (!locals.supabase || !user) return false;
	const { data, error: failure } = await locals.supabase.from('admin_users')
		.select('id').eq('id', user.id).maybeSingle();
	return !failure && Boolean(data);
}

export async function requireAdmin(locals: App.Locals) {
	if (!locals.supabase || !(await locals.getUser())) redirect(303, '/connexion');
	if (!(await isAdmin(locals))) error(403, 'Accès réservé à l’administration.');
	return locals.supabase;
}
