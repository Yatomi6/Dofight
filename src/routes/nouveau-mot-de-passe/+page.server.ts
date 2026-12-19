import { fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const user = await locals.getUser();
	if (!user || !locals.supabase) redirect(303, '/connexion');
	return { email: user.email ?? '' };
};

export const actions: Actions = {
	default: async ({ locals, request }) => {
		const user = await locals.getUser();
		if (!user || !locals.supabase) redirect(303, '/connexion');
		const parsed = z.object({
			password: z.string().min(8).max(128),
			confirmPassword: z.string()
		}).refine((data) => data.password === data.confirmPassword, { path: ['confirmPassword'] })
			.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) {
			return fail(400, { message: 'Choisis un mot de passe de 8 à 128 caractères et confirme-le à l’identique.' });
		}
		const { error } = await locals.supabase.auth.updateUser({ password: parsed.data.password });
		if (error) return fail(503, { message: 'Impossible de modifier le mot de passe. Redemande un lien si le précédent a expiré.' });
		redirect(303, '/compte');
	}
};
