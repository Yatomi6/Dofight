import { z } from 'zod';
import { error, fail, redirect } from '@sveltejs/kit';
import { resetAllDungeonBadgesCache } from '#lib/server/badges.js';
import { getDungeonDetails, listClasses, listDungeonOptions } from '#lib/server/catalogue.js';
import { listFightScreenshots, removeStoragePaths, uploadFightScreenshots } from '#lib/server/community.js';
import { publicationFormMessage, publicationRpcError, readPublicationForm, readScreenshotForm, totalDurationSeconds } from '#lib/server/publication.js';
import { scopeBlockMessage } from '#lib/server/siteSettings.js';
import type { ScreenshotKind } from '#lib/community.js';
import type { Actions, PageServerLoad } from './$types';

async function requireOwnFight(locals: App.Locals, id: string) {
	const user = await locals.getUser();
	const supabase = locals.supabase;
	if (!user || !supabase) redirect(303, '/connexion');
	const [fightResult, adminResult] = await Promise.all([supabase.from('fights').select('id,revision,encounter_id,author_id,turns,duration_seconds,video_url,description,game_version').eq('id', id).maybeSingle(), supabase.from('admin_users').select('id').eq('id', user.id).maybeSingle()]);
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
			revision: fight.revision,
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
		let captureChange = false;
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
			captureChange =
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
		const fields = { p_fight_id: fight.id, p_encounter_id: parsed.data.encounterId, p_turns: parsed.data.turns, p_duration_seconds: totalDurationSeconds(parsed.data), p_video_url: parsed.data.videoUrl, p_description: parsed.data.description, p_game_version: parsed.data.gameVersion, p_participants: parsed.data.participants, p_achievement_ids: parsed.data.achievements };
		const token = z.uuid().safeParse(form.get('requestId'));
		if (form.has('owner') && form.get('owner') !== user.id) return fail(409, { message: 'Compte modifié. Recharge la page.' });
		if (screenshotForm.manifestProvided && !token.success) return fail(409, { message: 'Recharge le formulaire avant de continuer.' });
		const prepared = await uploadFightScreenshots(supabase, user.id, screenshotForm.uploads);
		if (prepared.error) return fail('status' in prepared ? prepared.status : 400, { message: prepared.error });
		const images = [...screenshotForm.updates, ...screenshotForm.uploads.map(({ kind, caption, position }, index) => ({ kind, caption, position, path: prepared.uploaded[index] }))];
		const { data: result, error: rpcError } = token.success ? await supabase.rpc('save_publication', { p_fields: fields, p_token: token.data, p_revision: z.uuid().safeParse(form.get('revision')).data ?? null, p_images: captureChange ? images : null }) : await supabase.rpc('update_fight', fields);
		if (rpcError || (token.success && !result)) {
			const mapped = publicationRpcError(rpcError?.message);
			const cleaned = await removeStoragePaths(supabase, prepared.uploaded);
			return fail(mapped.status, { message: mapped.message + (cleaned ? '' : ' Nettoyage en attente.') });
		}
		resetAllDungeonBadgesCache();
		const kept = new Set(screenshotForm.updates.map((item) => item.id));
		if (
			!(await removeStoragePaths(
				supabase,
				existingRows.filter((row) => !kept.has(row.id)).map((row) => row.storage_path)
			))
		)
			return fail(503, { message: 'Modifications enregistrées. Nettoyage en attente.' });
		redirect(303, isAdmin ? '/administration' : '/compte');
	}
};
