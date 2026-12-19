import { error, fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { isAdmin } from '#lib/server/admin.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const user = await locals.getUser();
	if (!user || !locals.supabase) redirect(303, '/connexion');
	const [profile, publications] = await Promise.all([
		locals.supabase.from('profiles').select('display_name').eq('id', user.id).maybeSingle(),
		locals.supabase.from('fights')
			.select('id,turns,duration_seconds,created_at,encounters(title,kind,level,bosses(name,image))')
			.eq('author_id', user.id).order('created_at', { ascending: false })
	]);
	if (profile.error) error(503, 'Le profil est temporairement indisponible.');
	if (publications.error) error(503, 'Tes publications sont temporairement indisponibles.');
	const fights = (publications.data ?? []).map((row) => {
		const encounter = Array.isArray(row.encounters) ? row.encounters[0] : row.encounters;
		const bosses = encounter?.bosses;
		return {
			id: row.id as string,
			title: (encounter?.title as string | undefined) ?? 'Combat',
			kind: (encounter?.kind as string | undefined) ?? '',
			level: (encounter?.level as number | undefined) ?? 0,
			turns: row.turns as number,
			duration_seconds: row.duration_seconds as number,
			created_at: row.created_at as string,
			bosses: (Array.isArray(bosses) ? bosses : []).map((boss) => ({
				name: boss.name as string,
				image: (boss.image as string | null) ?? null
			}))
		};
	}).filter((fight) => fight.kind === 'Donjon');
	return {
		email: user.email ?? '',
		displayName: profile.data?.display_name ?? '',
		admin: await isAdmin(locals),
		publications: fights
	};
};

const profileSchema = z.object({ displayName: z.string().trim().min(2).max(40) });

export const actions: Actions = {
	profile: async ({ locals, request }) => {
		const user = await locals.getUser();
		if (!user || !locals.supabase) redirect(303, '/connexion');
		const result = profileSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!result.success) return fail(400, { message: 'Choisis un pseudo de 2 à 40 caractères.' });
		const { error } = await locals.supabase.from('profiles').upsert({ id: user.id, display_name: result.data.displayName });
		if (error) return fail(503, { message: 'Impossible d’enregistrer le profil. Réessaie plus tard.' });
		return { message: 'Profil enregistré.' };
	},
	logout: async ({ locals }) => {
		if (locals.supabase) {
			const { error } = await locals.supabase.auth.signOut({ scope: 'local' });
			if (error) return fail(503, { message: 'Impossible de te déconnecter. Réessaie plus tard.' });
		}
		redirect(303, '/');
	}
};
