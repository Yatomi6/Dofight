import { error, fail } from '@sveltejs/kit';
import { z } from 'zod';
import { getFight } from '#lib/server/catalogue.js';
import { getFavoriteState, listFightScreenshots, listFightTimestamps, removeFightScreenshotRows } from '#lib/server/community.js';
import { isAdmin } from '#lib/server/admin.js';
import { parseMarkerTimecode } from '#lib/markdown.js';
import { REPORT_REASONS, legacyReportReason, reportReasonValues } from '#lib/reports.js';
import type { Actions, PageServerLoad } from './$types';

const reportSchema = z.object({
	reasons: z.array(z.enum(reportReasonValues)).min(1).max(REPORT_REASONS.length),
	message: z.string().trim().max(1000).default('')
});

const timestampSchema = z.object({
	label: z.string().trim().min(1).max(80),
	timecode: z.string().trim().max(16)
});
const timestampIdSchema = z.object({ id: z.uuid() });
const fightIdSchema = z.string().regex(/^[a-z0-9-]+$/).max(100);

export const load: PageServerLoad = async ({ locals, params }) => {
	const [fight, user] = await Promise.all([getFight(locals.supabase, params.id), locals.getUser()]);
	if (!fight) error(404, 'Combat introuvable');
	const [screenshots, timestamps, favorite, admin] = await Promise.all([
		listFightScreenshots(locals.supabase, fight.id),
		listFightTimestamps(locals.supabase, fight.id),
		getFavoriteState(locals.supabase, fight.id, user?.id ?? null),
		user && locals.supabase ? isAdmin(locals) : Promise.resolve(false)
	]);
	return {
		fight,
		loggedIn: Boolean(user),
		userId: user?.id ?? null,
		admin,
		screenshots,
		timestamps,
		favoriteCount: favorite.count,
		favorited: favorite.favorited
	};
};

export const actions: Actions = {
	report: async ({ locals, params, request }) => {
		const user = await locals.getUser();
		if (!user || !locals.supabase) return fail(401, { message: 'Connecte-toi pour signaler un combat.' });
		const form = await request.formData();
		const reasons = [...new Set(form.getAll('reasons').map((value) => String(value)))];
		const parsed = reportSchema.safeParse({
			reasons,
			message: form.get('message') ?? ''
		});
		if (!parsed.success) return fail(400, { message: 'Choisis au moins un motif et limite ton message à 1000 caractères.' });
		const { error: failure } = await locals.supabase.from('fight_reports').insert({
			fight_id: params.id,
			reporter_id: user.id,
			reason: legacyReportReason(parsed.data.reasons[0]),
			reasons: parsed.data.reasons,
			message: parsed.data.message
		});
		if (failure) {
			if (failure.code === '23505') return fail(409, { message: 'Tu as déjà signalé ce combat.' });
			if (failure.message.includes('RATE_DAILY')) return fail(429, { message: 'Limite de signalements atteinte pour aujourd’hui.' });
			if (failure.message.includes('BANNED')) return fail(403, { message: 'Ton compte est suspendu.' });
			return fail(503, { message: 'Impossible d’envoyer le signalement. Réessaie plus tard.' });
		}
		return { message: 'Signalement envoyé. Merci, un administrateur va le vérifier.' };
	},
	favorite: async ({ locals, params, request }) => {
		const user = await locals.getUser();
		const supabase = locals.supabase;
		if (!user || !supabase) return fail(401, { message: 'Connecte-toi pour ajouter ce combat à tes favoris.' });
		const form = await request.formData();
		const wanted = form.get('favorite');
		if (wanted !== 'true' && wanted !== 'false') return fail(400, { message: 'Demande de favori invalide.' });
		const fightIdResult = fightIdSchema.safeParse(params.id);
		if (!fightIdResult.success) return fail(400, { message: 'Combat invalide.' });
		const fightId = fightIdResult.data;
		const published = await supabase.from('fights').select('id').eq('id', fightId).eq('published', true).maybeSingle();
		if (published.error) return fail(503, { message: 'Impossible de vérifier ce combat. Réessaie plus tard.' });
		if (!published.data) return fail(404, { message: 'Combat introuvable.' });
		const existing = await supabase.from('fight_favorites').select('fight_id')
			.eq('user_id', user.id).eq('fight_id', fightId).maybeSingle();
		if (existing.error) return fail(503, { message: 'Impossible de modifier tes favoris. Réessaie plus tard.' });
		let favoriteNow: boolean;
		if (existing.data) {
			if (wanted === 'true') return { message: 'Ce combat est déjà dans tes favoris.' };
			const { error: failure } = await supabase.from('fight_favorites').delete()
				.eq('user_id', user.id).eq('fight_id', fightId);
			if (failure) return fail(503, { message: 'Impossible de retirer ce favori. Réessaie plus tard.' });
			favoriteNow = false;
		} else {
			if (wanted === 'false') return { message: 'Ce combat n’est pas dans tes favoris.' };
			const { error: failure } = await supabase.from('fight_favorites').insert({ user_id: user.id, fight_id: fightId });
			if (failure && failure.code !== '23505') return fail(503, { message: 'Impossible d’ajouter ce favori. Réessaie plus tard.' });
			favoriteNow = true;
		}
		return { message: favoriteNow ? 'Combat ajouté à tes favoris.' : 'Combat retiré de tes favoris.' };
	},
	timestamp: async ({ locals, params, request }) => {
		const user = await locals.getUser();
		if (!user || !locals.supabase) return fail(401, { message: 'Connecte-toi pour ajouter un temps fort.' });
		const parsed = timestampSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Indique un élément (80 caractères max.) et un timecode valide (mm:ss, hh:mm:ss ou secondes).' });
		const seconds = parseMarkerTimecode(parsed.data.timecode);
		if (seconds === null) return fail(400, { message: 'Timecode invalide. Utilise mm:ss, hh:mm:ss ou un nombre de secondes.' });
		const fightIdResult = fightIdSchema.safeParse(params.id);
		if (!fightIdResult.success) return fail(400, { message: 'Combat invalide.' });
		const { error: failure } = await locals.supabase.from('fight_timestamps').insert({
			fight_id: fightIdResult.data,
			author_id: user.id,
			label: parsed.data.label,
			seconds
		});
		if (failure) {
			if (failure.message.includes('BANNED')) return fail(403, { message: 'Ton compte est suspendu.' });
			if (failure.message.includes('RATE_FIGHT')) return fail(429, { message: 'Limite de 20 temps forts atteinte pour ce combat.' });
			if (failure.message.includes('RATE_DAILY')) return fail(429, { message: 'Limite de temps forts atteinte pour aujourd’hui.' });
			if (failure.message.includes('AUTH_REQUIRED')) return fail(401, { message: 'Connecte-toi pour ajouter un temps fort.' });
			return fail(503, { message: 'Impossible d’enregistrer le temps fort. Réessaie plus tard.' });
		}
		return { message: 'Temps fort ajouté.' };
	},
	deleteTimestamp: async ({ locals, params, request }) => {
		const user = await locals.getUser();
		if (!user || !locals.supabase) return fail(401, { message: 'Connecte-toi pour gérer tes temps forts.' });
		const parsed = timestampIdSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Temps fort invalide.' });
		// La RLS autorise l'auteur du temps fort ou un administrateur.
		const { error: failure } = await locals.supabase.from('fight_timestamps').delete()
			.eq('id', parsed.data.id).eq('fight_id', params.id);
		if (failure) return fail(503, { message: 'Impossible de supprimer ce temps fort. Réessaie plus tard.' });
		return { message: 'Temps fort supprimé.' };
	},
	removeScreenshot: async ({ locals, params, request }) => {
		const user = await locals.getUser();
		const supabase = locals.supabase;
		if (!user || !supabase) return fail(401, { message: 'Connecte-toi pour gérer les captures.' });
		const parsed = timestampIdSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Capture invalide.' });
		const [fightResult, adminResult] = await Promise.all([
			supabase.from('fights').select('author_id').eq('id', params.id).maybeSingle(),
			supabase.from('admin_users').select('id').eq('id', user.id).maybeSingle()
		]);
		const ownsFight = fightResult.data?.author_id === user.id || Boolean(adminResult.data);
		if (!ownsFight) return fail(403, { message: 'Tu ne peux pas modifier les captures de ce combat.' });
		const { error: failure } = await removeFightScreenshotRows(supabase, params.id, [parsed.data.id]);
		if (failure) return fail(503, { message: failure });
		return { message: 'Capture supprimée.' };
	}
};
