import { fail } from '@sveltejs/kit';
import { z } from 'zod';
import { TERMS_UPDATED_LABEL, TERMS_VERSION } from '#lib/legal.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	let accepted = false;
	let acceptedVersion = '';
	const user = await locals.getUser();
	if (user && locals.supabase) {
		const { data } = await locals.supabase.from('terms_acceptances').select('version').eq('user_id', user.id).maybeSingle();
		acceptedVersion = (data as { version?: string | null } | null)?.version ?? '';
		accepted = acceptedVersion === TERMS_VERSION;
	}
	return {
		loggedIn: Boolean(user),
		termsVersion: TERMS_VERSION,
		termsUpdatedLabel: TERMS_UPDATED_LABEL,
		accepted,
		acceptedVersion
	};
};

export const actions: Actions = {
	acceptTerms: async ({ locals, request }) => {
		const user = await locals.getUser();
		if (!user || !locals.supabase) return fail(401, { message: 'Connecte-toi pour accepter les conditions générales.' });
		const parsed = z.object({ version: z.literal(TERMS_VERSION) }).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Version des conditions invalide. Recharge la page.' });
		const { data, error } = await locals.supabase.rpc('accept_terms', { p_version: TERMS_VERSION });
		if (error || data !== true) return fail(503, { message: 'Impossible d’enregistrer ton acceptation. Réessaie plus tard.' });
		return { message: 'Conditions générales acceptées pour la version du ' + TERMS_UPDATED_LABEL + '.' };
	}
};
