import { error, fail } from '@sveltejs/kit';
import { z } from 'zod';
import { getFight } from '#lib/server/catalogue.js';
import type { Actions, PageServerLoad } from './$types';

const reportSchema = z.object({
	reason: z.enum(['spam', 'insulte', 'contenu_illegal', 'erreur', 'autre']),
	message: z.string().trim().max(1000).default('')
});

export const load: PageServerLoad = async ({ locals, params }) => {
	const [fight, user] = await Promise.all([getFight(locals.supabase, params.id), locals.getUser()]);
	if (!fight) error(404, 'Combat introuvable');
	return { fight, loggedIn: Boolean(user) };
};

export const actions: Actions = {
	report: async ({ locals, params, request }) => {
		const user = await locals.getUser();
		if (!user || !locals.supabase) return fail(401, { message: 'Connecte-toi pour signaler un combat.' });
		const parsed = reportSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Choisis un motif et limite ton message à 1000 caractères.' });
		const { error: failure } = await locals.supabase.from('fight_reports').insert({
			fight_id: params.id,
			reporter_id: user.id,
			reason: parsed.data.reason,
			message: parsed.data.message
		});
		if (failure) {
			if (failure.code === '23505') return fail(409, { message: 'Tu as déjà signalé ce combat.' });
			if (failure.message.includes('RATE_DAILY')) return fail(429, { message: 'Limite de signalements atteinte pour aujourd’hui.' });
			if (failure.message.includes('BANNED')) return fail(403, { message: 'Ton compte est suspendu.' });
			return fail(503, { message: 'Impossible d’envoyer le signalement. Réessaie plus tard.' });
		}
		return { message: 'Signalement envoyé. Merci, un administrateur va le vérifier.' };
	}
};
