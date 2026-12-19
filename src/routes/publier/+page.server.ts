import { fail, redirect } from '@sveltejs/kit';
import { listClasses, listDungeonOptions } from '#lib/server/catalogue.js';
import { publicationRpcError, readPublicationForm, totalDurationSeconds } from '#lib/server/publication.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	let user = null;
	if (locals.supabase) user = await locals.getUser();
	const [classes, dungeonOptions, profile] = await Promise.all([
		listClasses(locals.supabase),
		listDungeonOptions(locals.supabase),
		user && locals.supabase
			? locals.supabase.from('profiles').select('display_name').eq('id', user.id).maybeSingle()
			: Promise.resolve({ data: null, error: null })
	]);
	return {
		classes,
		dungeonOptions,
		loggedIn: Boolean(user && locals.supabase),
		hasPseudo: Boolean(profile.data?.display_name && profile.data.display_name.trim().length >= 2)
	};
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const user = await locals.getUser();
		const supabase = locals.supabase;
		if (!user || !supabase) return fail(401, { message: 'Connecte-toi pour publier un combat.' });
		const parsed = readPublicationForm(await request.formData());
		if (!parsed.success) {
			return fail(400, { message: 'Vérifie le combat, la composition, les niveaux, les tours, le temps, la vidéo et la description.' });
		}
		const { data: fightId, error: rpcError } = await supabase.rpc('create_fight', {
			p_encounter_id: parsed.data.encounterId,
			p_turns: parsed.data.turns,
			p_duration_seconds: totalDurationSeconds(parsed.data),
			p_video_url: parsed.data.videoUrl,
			p_description: parsed.data.description,
			p_participants: parsed.data.participants,
			p_achievement_ids: parsed.data.achievements
		});
		if (rpcError || !fightId) {
			const mapped = publicationRpcError(rpcError?.message);
			return fail(mapped.status, { message: mapped.message });
		}
		redirect(303, '/combats/' + fightId);
	}
};
