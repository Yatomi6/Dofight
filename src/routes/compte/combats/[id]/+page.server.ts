import { error, fail, redirect } from '@sveltejs/kit';
import { getEncounter, listReferences } from '#lib/server/catalogue.js';
import { checkPublicationReferences, readPublicationForm, totalDurationSeconds } from '#lib/server/publication.js';
import type { Actions, PageServerLoad } from './$types';

async function requireOwnFight(locals: App.Locals, id: string) {
	const user = await locals.getUser();
	const supabase = locals.supabase;
	if (!user || !supabase) redirect(303, '/connexion');
	const { data, error: failure } = await supabase.from('fights')
		.select('id,encounter_id,turns,duration_seconds,video_url,description')
		.eq('id', id).eq('author_id', user.id).maybeSingle();
	if (failure) error(503, 'La publication est temporairement indisponible.');
	if (!data) error(404, 'Publication introuvable');
	const encounter = await getEncounter(supabase, data.encounter_id);
	if (!encounter) error(404, 'Publication introuvable');
	return { user, supabase, fight: data };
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
		const { user, supabase, fight } = await requireOwnFight(locals, params.id);
		const parsed = readPublicationForm(await request.formData());
		if (!parsed.success) {
			return fail(400, { message: 'Vérifie le combat, la composition, les niveaux, les tours, le temps, la vidéo et la description.' });
		}
		const checked = await checkPublicationReferences(supabase, parsed.data);
		if (checked.message) return fail(400, { message: checked.message });
		const encounter = checked.encounter!;
		const achievementIds = checked.achievementIds ?? [];

		const { error: updateError } = await supabase.from('fights').update({
			encounter_id: encounter.id,
			turns: parsed.data.turns,
			duration_seconds: totalDurationSeconds(parsed.data),
			video_url: parsed.data.videoUrl,
			description: parsed.data.description
		}).eq('id', fight.id).eq('author_id', user.id);
		if (updateError) return fail(503, { message: 'Impossible d’enregistrer les modifications. Réessaie plus tard.' });

		const { error: deleteTeamError } = await supabase.from('fight_participants').delete().eq('fight_id', fight.id);
		const { error: deleteAchievementError } = await supabase.from('fight_achievements').delete().eq('fight_id', fight.id);
		if (deleteTeamError || deleteAchievementError) {
			return fail(503, { message: 'Impossible d’enregistrer les modifications. Réessaie plus tard.' });
		}
		const { error: teamError } = await supabase.from('fight_participants').insert(
			parsed.data.participants.map((participant, index) => ({
				fight_id: fight.id,
				position: index + 1,
				class_id: participant.class_id,
				level: participant.level,
				stuff: participant.stuff
			}))
		);
		const { error: achievementError } = achievementIds.length
			? await supabase.from('fight_achievements').insert(
				achievementIds.map((achievementId) => ({
					fight_id: fight.id,
					achievement_id: achievementId,
					encounter_id: encounter.id
				}))
			)
			: { error: null };
		if (teamError || achievementError) {
			return fail(503, { message: 'Les détails du combat sont enregistrés, mais pas la composition. Réessaie de modifier la publication.' });
		}
		redirect(303, '/compte');
	}
};
