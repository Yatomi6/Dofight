import { error, fail, redirect } from '@sveltejs/kit';
import { getDungeonDetails, listClasses, listDungeonOptions } from '#lib/server/catalogue.js';
import { listFightScreenshots, removeFightScreenshotRows, uploadFightScreenshots } from '#lib/server/community.js';
import { publicationRpcError, readPublicationForm, readScreenshotForm, totalDurationSeconds } from '#lib/server/publication.js';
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
	return { user, supabase, fight: data, isAdmin };
}

export const load: PageServerLoad = async ({ locals, params }) => {
	const { supabase, fight } = await requireOwnFight(locals, params.id);
	const [dungeon, classes, dungeonOptions, participants, achievements, screenshots] = await Promise.all([
		getDungeonDetails(supabase, fight.encounter_id),
		listClasses(supabase),
		listDungeonOptions(supabase),
		supabase.from('fight_participants').select('position,class_id,level,stuff').eq('fight_id', fight.id).order('position'),
		supabase.from('fight_achievements').select('achievement_id').eq('fight_id', fight.id),
		listFightScreenshots(supabase, fight.id)
	]);
	if (!dungeon) error(404, 'Publication introuvable');
	if (participants.error || achievements.error) error(503, 'La publication est temporairement indisponible.');
	return {
		classes,
		dungeonOptions,
		loggedIn: true,
		hasPseudo: true,
		initialDungeon: dungeon,
		initialScreenshots: screenshots,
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
		const { user, supabase, fight, isAdmin } = await requireOwnFight(locals, params.id);
		const form = await request.formData();
		const screenshotForm = readScreenshotForm(form);
		if (screenshotForm.error) return fail(400, { message: screenshotForm.error });
		const parsed = readPublicationForm(form);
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
		// Retirer d'abord les captures cochées pour permettre de remplacer l'écran de fin de combat.
		if (screenshotForm.removals.length) {
			const removal = await removeFightScreenshotRows(supabase, fight.id, screenshotForm.removals);
			if (removal.error) return fail(503, { message: 'Combat enregistré, mais ' + removal.error.charAt(0).toLowerCase() + removal.error.slice(1) });
		}
		if (screenshotForm.uploads.length) {
			const uploadResult = await uploadFightScreenshots(supabase, fight.id, user.id, screenshotForm.uploads);
			if (uploadResult.error) return fail(400, { message: 'Combat enregistré, mais ' + uploadResult.error.charAt(0).toLowerCase() + uploadResult.error.slice(1) });
		}
		if (screenshotForm.removals.length || screenshotForm.uploads.length) {
			const { error: notifyError } = await supabase.rpc('notify_fight_screenshots', { p_fight_id: fight.id });
			if (notifyError) return fail(503, { message: 'Combat enregistré, mais impossible de prévenir tes abonnés. Réessaie plus tard.' });
		}
		redirect(303, isAdmin ? '/administration' : '/compte');
	}
};
