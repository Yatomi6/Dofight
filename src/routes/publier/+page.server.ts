import { fail, redirect } from '@sveltejs/kit';
import { isAdmin } from '#lib/server/admin.js';
import { resetAllDungeonBadgesCache } from '#lib/server/badges.js';
import { listClasses, listDungeonOptions } from '#lib/server/catalogue.js';
import { uploadFightScreenshots } from '#lib/server/community.js';
import { publicationFormMessage, publicationRpcError, readPublicationForm, readScreenshotForm, totalDurationSeconds } from '#lib/server/publication.js';
import { scopeBlockMessage } from '#lib/server/siteSettings.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	let user = null;
	if (locals.supabase) user = await locals.getUser();
	const [classes, dungeonOptions, profile] = await Promise.all([listClasses(locals.supabase), listDungeonOptions(locals.supabase), user && locals.supabase ? locals.supabase.from('profiles').select('display_name').eq('id', user.id).maybeSingle() : Promise.resolve({ data: null, error: null })]);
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
		const publicationBlock = scopeBlockMessage(locals.siteSettings, 'publications');
		if (publicationBlock && !(await isAdmin(locals))) return fail(503, { message: publicationBlock });
		const form = await request.formData();
		const screenshotForm = readScreenshotForm(form);
		if (screenshotForm.error) return fail(400, { message: screenshotForm.error });
		if (screenshotForm.uploads.length) {
			const screenshotBlock = scopeBlockMessage(locals.siteSettings, 'screenshots');
			if (screenshotBlock && !(await isAdmin(locals))) return fail(503, { message: screenshotBlock + ' Publie le combat sans capture ou réessaie plus tard.' });
		}
		const parsed = readPublicationForm(form);
		if (!parsed.success) {
			return fail(400, { message: publicationFormMessage(parsed.error) });
		}
		const { data: fightId, error: rpcError } = await supabase.rpc('create_fight', {
			p_encounter_id: parsed.data.encounterId,
			p_turns: parsed.data.turns,
			p_duration_seconds: totalDurationSeconds(parsed.data),
			p_video_url: parsed.data.videoUrl,
			p_description: parsed.data.description,
			p_game_version: parsed.data.gameVersion,
			p_participants: parsed.data.participants,
			p_achievement_ids: parsed.data.achievements
		});
		if (rpcError || !fightId) {
			const mapped = publicationRpcError(rpcError?.message);
			return fail(mapped.status, { message: mapped.message });
		}
		if (screenshotForm.uploads.length) {
			const uploadResult = await uploadFightScreenshots(supabase, String(fightId), user.id, screenshotForm.uploads);
			if (uploadResult.error) {
				await supabase.from('fights').delete().eq('id', fightId).eq('author_id', user.id);
				resetAllDungeonBadgesCache();
				return fail(400, { message: uploadResult.error });
			}
		}
		resetAllDungeonBadgesCache();
		redirect(303, '/combats/' + fightId);
	}
};
