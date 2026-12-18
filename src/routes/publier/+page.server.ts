import { fail } from '@sveltejs/kit';
import { z } from 'zod';
import { getEncounter, listEncounters } from '#lib/server/catalogue.js';
import type { Actions, PageServerLoad } from './$types';

const draftSchema = z.object({
	encounterId: z.string().regex(/^[a-z0-9-]+$/).max(100),
	description: z.string().trim().min(1).max(10000)
});

export const load: PageServerLoad = async ({ locals }) => {
	const encounters = await listEncounters(locals.supabase);
	return { encounters: locals.supabase ? encounters.filter((entry) => !entry.is_demo) : encounters };
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const parsed = draftSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Sélectionne un combat du catalogue et décris ta stratégie.' });
		const encounter = await getEncounter(locals.supabase, parsed.data.encounterId);
		if (!encounter || (locals.supabase && encounter.is_demo)) return fail(400, { message: 'Ce combat n’est plus disponible. Choisis une autre proposition.' });
		return {
			draft: { encounterId: encounter.id, description: parsed.data.description }
		};
	}
};
