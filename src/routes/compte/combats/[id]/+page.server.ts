import { error, fail, redirect } from '@sveltejs/kit';
import { getEncounter, listReferences } from '#lib/server/catalogue.js';
import { publicationRpcError, readPublicationForm, totalDurationSeconds } from '#lib/server/publication.js';
import type { Actions, PageServerLoad } from './$types';

async function requireOwnFight(locals: App.Locals, id: string) {
	const user = await locals.getUser();
	const supabase = locals.supabase;
	if (!user || !supabase) redirect(303, '/connexion');
	const [fightResult, adminResult] = await Promise.all([
		supabase.from('fights')
			.select('id,encounter_id,author_id,turns,duration_seconds,video_url,description')
			.eq('id', id).maybeSingle(),
		supabase.from('admin_users').select('id').eq('id', user.id).maybeSingle()
	]);
	if (fightResult.error) error(503, 'La publication est temporairement indisponible.');
	const isAdmin = Boolean(adminResult.data);
	const data = fightResult.data;
	if (!data || (data.author_id !== user.id && !isAdmin)) error(404, 'Publication introuvable');
	const encounter = await getEncounter(supabase, data.encounter_id);
	if (!encounter) error(404, 'Publication introuvable');
	return { user, supabase, fight: data, isAdmin };
}

export const load: PageServerLoad = async ({ locals, params }) => {
	const { supabase, fight } = await requireOwnFight(locals, params.id);
	const [references, participants, achievements] = await Promise.all([
		listReferences(supabase),
		supabase.from('fight_participants').select('position,class_id,level,stuff').eq('fight_id', fight.id).order('position'),
		supabase.from('fight_achievements').select('achievement_id').eq('fight_id', fight.id)
	]);
	if (participants.error || achievements.error) error(503, 'La publication est temporairement indisponible.');
	const encounters = references.encounters.filter((entry) => !entry.is_demo);
	const ids = new Set(encounters.map((entry) => entry.id));
	return {
		encounters,
		bosses: references.bosses.filter((boss) => ids.has(boss.encounter_id)),
		classes: references.classes,
		achievements: references.achievements.filter((achievement) => ids.has(achievement.encounter_id)),
		loggedIn: true,
		hasPseudo: true,
		current: {
			id: fight.id,
			encounterId: fight.encounter_id,
			description: fight.description,
			turns: fight.turns,
			durationSeconds: fight.duration_seconds,
			videoUrl: fight.video_url,
			participants: (participants.data ?? []).map((row) => ({
				class_id: row.class_id,
				level: row.level,
				stuff: row.stuff
			})),
			achievements: (achievements.data ?? []).map((row) => row.achievement_id)
		}
	};
};

export const actions: Actions = {
	default: async ({ locals, params, request }) => {
		const { supabase, fight, isAdmin } = await requireOwnFight(locals, params.id);
		const parsed = readPublicationForm(await request.formData());
		if (!parsed.success) {
			return fail(400, { message: 'Vérifie le combat, la composition, les niveaux, les tours, le temps, la vidéo et la description.' });
		}
		const { error: rpcError } = await supabase.rpc('update_fight', {
			p_fight_id: fight.id,
			p_encounter_id: parsed.data.encounterId,
			p_turns: parsed.data.turns,
			p_duration_seconds: totalDurationSeconds(parsed.data),
			p_video_url: parsed.data.videoUrl,
			p_description: parsed.data.description,
			p_participants: parsed.data.participants,
			p_achievement_ids: parsed.data.achievements
		});
		if (rpcError) {
			const mapped = publicationRpcError(rpcError.message);
			return fail(mapped.status, { message: mapped.message });
		}
		redirect(303, isAdmin ? '/administration' : '/compte');
	}
};
