import { fail, redirect } from '@sveltejs/kit';
import { listReferences } from '#lib/server/catalogue.js';
import { checkPublicationReferences, readPublicationForm, totalDurationSeconds } from '#lib/server/publication.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const [references, user] = await Promise.all([
		listReferences(locals.supabase),
		locals.getUser()
	]);
	const encounters = locals.supabase
		? references.encounters.filter((entry) => !entry.is_demo)
		: references.encounters;
	const ids = new Set(encounters.map((entry) => entry.id));
	return {
		encounters,
		bosses: references.bosses.filter((boss) => ids.has(boss.encounter_id)),
		classes: references.classes,
		achievements: references.achievements.filter((achievement) => ids.has(achievement.encounter_id)),
		loggedIn: Boolean(user && locals.supabase)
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
		const checked = await checkPublicationReferences(supabase, parsed.data);
		if (checked.message) return fail(400, { message: checked.message });
		const encounter = checked.encounter!;
		const achievementIds = checked.achievementIds ?? [];

		const fightId = crypto.randomUUID();
		const { error: fightError } = await supabase.from('fights').insert({
			id: fightId,
			encounter_id: encounter.id,
			author_id: user.id,
			turns: parsed.data.turns,
			duration_seconds: totalDurationSeconds(parsed.data),
			video_url: parsed.data.videoUrl,
			description: parsed.data.description,
			published: true
		});
		if (fightError) return fail(503, { message: 'Impossible de publier le combat. Réessaie plus tard.' });

		const { error: teamError } = await supabase.from('fight_participants').insert(
			parsed.data.participants.map((participant, index) => ({
				fight_id: fightId,
				position: index + 1,
				class_id: participant.class_id,
				level: participant.level,
				stuff: participant.stuff
			}))
		);
		const { error: achievementError } = achievementIds.length
			? await supabase.from('fight_achievements').insert(
				achievementIds.map((achievementId) => ({
					fight_id: fightId,
					achievement_id: achievementId,
					encounter_id: encounter.id
				}))
			)
			: { error: null };
		if (teamError || achievementError) {
			await supabase.from('fights').delete().eq('id', fightId);
			return fail(503, { message: 'Impossible de publier le combat. Réessaie plus tard.' });
		}
		redirect(303, '/combats/' + fightId);
	}
};
