import { error, fail, redirect } from '@sveltejs/kit';
import { resetAllDungeonBadgesCache } from '#lib/server/badges.js';
import { getDungeonDetails, listClasses, listDungeonOptions } from '#lib/server/catalogue.js';
import { listFightScreenshots, removeFightScreenshotRows, uploadFightScreenshots } from '#lib/server/community.js';
import { publicationFormMessage, publicationRpcError, readPublicationForm, readScreenshotForm, totalDurationSeconds } from '#lib/server/publication.js';
import { scopeBlockMessage } from '#lib/server/siteSettings.js';
import type { ScreenshotKind } from '#lib/community.js';
import type { Actions, PageServerLoad } from './$types';

async function requireOwnFight(locals: App.Locals, id: string) {
	const user = await locals.getUser();
	const supabase = locals.supabase;
	if (!user || !supabase) redirect(303, '/connexion');
	const [fightResult, adminResult] = await Promise.all([supabase.from('fights').select('id,encounter_id,author_id,turns,duration_seconds,video_url,description,game_version').eq('id', id).maybeSingle(), supabase.from('admin_users').select('id').eq('id', user.id).maybeSingle()]);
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
			gameVersion: fight.game_version,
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
		const publicationBlock = scopeBlockMessage(locals.siteSettings, 'publications');
		if (publicationBlock && !isAdmin) return fail(503, { message: publicationBlock });
		const form = await request.formData();
		let screenshotForm: ReturnType<typeof readScreenshotForm>;
		let existingRows: { id: string; storage_path: string; kind: ScreenshotKind; caption: string; position: number }[] = [];
		if (form.get('screenshotManifest') === null) {
			// Ancien formulaire sans captures : on ne touche pas aux captures existantes.
			screenshotForm = readScreenshotForm(form);
			if (screenshotForm.error) return fail(400, { message: screenshotForm.error });
		} else {
			const { data: existingScreenshotRows, error: existingScreenshotsError } = await supabase.from('fight_screenshots').select('id,storage_path,kind,caption,position').eq('fight_id', fight.id);
			if (existingScreenshotsError) return fail(503, { message: 'Impossible de vérifier les captures existantes. Réessaie plus tard.' });
			existingRows = (existingScreenshotRows ?? []) as {
				id: string;
				storage_path: string;
				kind: ScreenshotKind;
				caption: string;
				position: number;
			}[];
			screenshotForm = readScreenshotForm(
				form,
				existingRows.map((row) => row.id)
			);
			if (screenshotForm.error) return fail(400, { message: screenshotForm.error });
			const keptIdsPreview = new Set(screenshotForm.updates.map((update) => update.id));
			const oldByIdPreview = new Map(existingRows.map((row) => [row.id, row]));
			const captureChange =
				screenshotForm.uploads.length > 0 ||
				existingRows.some((row) => !keptIdsPreview.has(row.id)) ||
				screenshotForm.updates.some((update) => {
					const old = oldByIdPreview.get(update.id);
					return !old || old.kind !== update.kind || old.caption !== update.caption || old.position !== update.position;
				});
			if (captureChange) {
				const screenshotBlock = scopeBlockMessage(locals.siteSettings, 'screenshots');
				if (screenshotBlock && !isAdmin) return fail(503, { message: screenshotBlock });
			}
		}
		const parsed = readPublicationForm(form);
		if (!parsed.success) {
			return fail(400, { message: publicationFormMessage(parsed.error) });
		}
		const { error: rpcError } = await supabase.rpc('update_fight', {
			p_fight_id: fight.id,
			p_encounter_id: parsed.data.encounterId,
			p_turns: parsed.data.turns,
			p_duration_seconds: totalDurationSeconds(parsed.data),
			p_video_url: parsed.data.videoUrl,
			p_description: parsed.data.description,
			p_game_version: parsed.data.gameVersion,
			p_participants: parsed.data.participants,
			p_achievement_ids: parsed.data.achievements
		});
		if (rpcError) {
			const mapped = publicationRpcError(rpcError.message);
			return fail(mapped.status, { message: mapped.message });
		}
		resetAllDungeonBadgesCache();
		if (screenshotForm.manifestProvided) {
			// Retirer les captures supprimées, puis libérer l’unique place d’écran de fin si nécessaire.
			const keptIds = new Set(screenshotForm.updates.map((update) => update.id));
			const removedIds = existingRows.filter((row) => !keptIds.has(row.id)).map((row) => row.id);
			if (removedIds.length) {
				const removal = await removeFightScreenshotRows(supabase, fight.id, removedIds);
				if (removal.error)
					return fail(503, {
						message: 'Combat enregistré, mais ' + removal.error.charAt(0).toLowerCase() + removal.error.slice(1)
					});
			}
			const oldById = new Map(existingRows.map((row) => [row.id, row]));
			const finRowsToFree = screenshotForm.updates.filter((update) => oldById.get(update.id)?.kind === 'fin_combat' && update.kind !== 'fin_combat').map((update) => update.id);
			if (finRowsToFree.length) {
				const { error: freeError } = await supabase.from('fight_screenshots').update({ kind: 'autre' }).eq('fight_id', fight.id).in('id', finRowsToFree);
				if (freeError)
					return fail(503, {
						message: 'Combat enregistré, mais impossible de mettre à jour les captures. Réessaie plus tard.'
					});
			}
			if (screenshotForm.uploads.length) {
				const uploadResult = await uploadFightScreenshots(supabase, fight.id, user.id, screenshotForm.uploads);
				if (uploadResult.error)
					return fail(400, {
						message: 'Combat enregistré, mais ' + uploadResult.error.charAt(0).toLowerCase() + uploadResult.error.slice(1)
					});
			}
			for (const update of screenshotForm.updates) {
				const { error: updateError } = await supabase.from('fight_screenshots').update({ kind: update.kind, caption: update.caption, position: update.position }).eq('id', update.id).eq('fight_id', fight.id);
				if (updateError)
					return fail(503, {
						message: 'Combat enregistré, mais impossible de mettre à jour les captures. Réessaie plus tard.'
					});
			}
			const metadataChanged = screenshotForm.updates.some((update) => {
				const old = oldById.get(update.id);
				return !old || old.kind !== update.kind || old.caption !== update.caption || old.position !== update.position;
			});
			if (removedIds.length || screenshotForm.uploads.length || metadataChanged) {
				const { error: notifyError } = await supabase.rpc('notify_fight_screenshots', { p_fight_id: fight.id });
				if (notifyError)
					return fail(503, {
						message: 'Combat enregistré, mais impossible de prévenir tes abonnés. Réessaie plus tard.'
					});
			}
		}
		redirect(303, isAdmin ? '/administration' : '/compte');
	}
};
