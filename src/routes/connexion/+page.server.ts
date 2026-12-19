import { fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { safeNextPath } from '#lib/navigation.js';
import type { Actions, PageServerLoad } from './$types';

const credentials = z.object({
	email: z.email().max(254),
	password: z.string().min(8).max(128)
});

export const load: PageServerLoad = async ({ locals, url }) => {
	const next = safeNextPath(url.searchParams.get('next'));
	if (await locals.getUser()) redirect(303, next);
	return { callbackFailed: url.searchParams.has('confirmation'), next };
};

export const actions: Actions = {
	login: async ({ request, locals }) => {
		const form = await request.formData();
		const next = safeNextPath(form.get('next') as string | null);
		const result = credentials.safeParse(Object.fromEntries(form));
		if (!result.success) return fail(400, { message: 'Vérifie ton adresse e-mail et ton mot de passe.', next });
		if (!locals.supabase) return fail(503, { message: 'Les comptes seront disponibles une fois la base connectée.', next });
		const { error } = await locals.supabase.auth.signInWithPassword(result.data);
		if (error) return fail(400, { message: 'Connexion impossible. Vérifie tes identifiants et la confirmation de ton adresse.', next });
		redirect(303, next);
	},
	signup: async ({ request, locals, url }) => {
		const form = await request.formData();
		const next = safeNextPath(form.get('next') as string | null);
		const result = credentials.safeParse(Object.fromEntries(form));
		if (!result.success) return fail(400, { message: 'Indique une adresse e-mail valide et un mot de passe d’au moins 8 caractères.', next });
		if (form.get('acceptTerms') !== 'on') {
			return fail(400, { message: 'Tu dois accepter les conditions générales et la politique de confidentialité.', next });
		}
		if (!locals.supabase) return fail(503, { message: 'Les comptes seront disponibles une fois la base connectée.', next });
		const { data, error } = await locals.supabase.auth.signUp({
			...result.data,
			options: { emailRedirectTo: new URL('/auth/callback', url.origin).href }
		});
		if (error) return fail(400, { message: 'Inscription impossible pour le moment. Réessaie plus tard.', next });
		if (data.session) redirect(303, next);
		return { message: 'Vérifie ta boîte mail pour confirmer ton adresse.', success: true };
	}
};
