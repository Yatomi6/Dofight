import { fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	if (await locals.getUser()) redirect(303, '/compte');
	return {};
};

export const actions: Actions = {
	default: async ({ locals, request, url }) => {
		const parsed = z.object({ email: z.email().max(254) }).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Indique une adresse e-mail valide.' });
		if (!locals.supabase) return fail(503, { message: 'La réinitialisation sera disponible une fois la base connectée.' });
		const { error } = await locals.supabase.auth.resetPasswordForEmail(parsed.data.email, {
			redirectTo: new URL('/auth/callback?next=/nouveau-mot-de-passe', url.origin).href
		});
		if (error) {
			if (error.status === 429) return fail(429, { message: 'Trop de demandes. Patiente quelques minutes avant de réessayer.' });
			return fail(503, { message: 'Impossible d’envoyer l’e-mail pour le moment. Réessaie plus tard.' });
		}
		return { message: 'Si un compte existe avec cette adresse, un e-mail de réinitialisation vient d’être envoyé. Pense à vérifier les indésirables.' };
	}
};
