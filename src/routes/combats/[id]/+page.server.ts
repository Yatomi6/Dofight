import { error, fail } from '@sveltejs/kit';
import { z } from 'zod';
import { PUBLIC_FIGHT_KINDS } from '#lib/catalogue.js';
import { MAX_TIMESTAMPS_PER_DAY, MAX_TIMESTAMPS_PER_FIGHT } from '#lib/community.js';
import { getFight } from '#lib/server/catalogue.js';
import { getFavoriteState, getFightManagementAccess, listFightScreenshots, listFightTimestamps, removeFightScreenshotRows } from '#lib/server/community.js';
import { removeStoragePaths } from '#lib/server/community.js';
import { requireAdmin, isAdmin } from '#lib/server/admin.js';
import { scopeBlockMessage } from '#lib/server/siteSettings.js';
import { parseMarkerTimecode } from '#lib/markdown.js';
import { MAX_REPORTS_PER_DAY, REPORT_REASONS, legacyReportReason, reportReasonValues } from '#lib/reports.js';
import type { Actions, PageServerLoad } from './$types';

const reportSchema = z.object({
	reasons: z.array(z.enum(reportReasonValues)).min(1).max(REPORT_REASONS.length),
	message: z.string().trim().max(1000).default('')
});

const timestampSchema = z.object({
	title: z.string().trim().min(1).max(60),
	label: z.string().trim().min(1).max(80),
	timecode: z.string().trim().max(16)
});
const timestampIdSchema = z.object({ id: z.uuid() });
const fightIdSchema = z
	.string()
	.regex(/^[a-z0-9-]+$/)
	.max(100);

export const load: PageServerLoad = async ({ locals, params }) => {
	const [fight, user] = await Promise.all([getFight(locals.supabase, params.id), locals.getUser()]);
	if (!fight) error(404, 'Combat introuvable');
	const admin = user && locals.supabase ? await isAdmin(locals) : false;
	const canManageTimestamps = Boolean(user && (admin || fight.author_id === user.id));
	const [screenshots, timestamps, favorite] = await Promise.all([listFightScreenshots(locals.supabase, fight.id), listFightTimestamps(locals.supabase, fight.id, { id: user?.id ?? null, canManage: canManageTimestamps }), getFavoriteState(locals.supabase, fight.id, user?.id ?? null)]);
	return {
		fight,
		loggedIn: Boolean(user),
		userId: user?.id ?? null,
		admin,
		canManageTimestamps,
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
			if (failure.message.includes('RATE_DAILY')) return fail(429, { message: `Limite de ${MAX_REPORTS_PER_DAY} signalements atteinte pour aujourd’hui.` });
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
		const published = await supabase.from('fight_catalogue').select('id').eq('id', fightId).in('kind', PUBLIC_FIGHT_KINDS).maybeSingle();
		if (published.error) return fail(503, { message: 'Impossible de vérifier ce combat. Réessaie plus tard.' });
		if (!published.data) return fail(404, { message: 'Combat introuvable.' });
		const existing = await supabase.from('fight_favorites').select('fight_id').eq('user_id', user.id).eq('fight_id', fightId).maybeSingle();
		if (existing.error) return fail(503, { message: 'Impossible de modifier tes favoris. Réessaie plus tard.' });
		let favoriteNow: boolean;
		if (existing.data) {
			if (wanted === 'true') return { message: 'Ce combat est déjà dans tes favoris.' };
			const { error: failure } = await supabase.from('fight_favorites').delete().eq('user_id', user.id).eq('fight_id', fightId);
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
		if (!user || !locals.supabase) return fail(401, { message: 'Connecte-toi pour ajouter un timecode.' });
		const form = await request.formData();
		const rawTitle = String(form.get('title') ?? '')
			.trim()
			.slice(0, 60);
		const parsed = timestampSchema.safeParse(Object.fromEntries(form));
		if (!parsed.success)
			return fail(400, {
				message: 'Indique un titre (60 caractères max.), un libellé (80 caractères max.) et un timecode valide (mm:ss, hh:mm:ss ou secondes).',
				timestampTitle: rawTitle
			});
		const timestampTitle = parsed.data.title;
		const seconds = parseMarkerTimecode(parsed.data.timecode);
		if (seconds === null)
			return fail(400, {
				message: 'Timecode invalide. Utilise mm:ss, hh:mm:ss ou un nombre de secondes.',
				timestampTitle
			});
		const fightIdResult = fightIdSchema.safeParse(params.id);
		if (!fightIdResult.success) return fail(400, { message: 'Combat invalide.', timestampTitle });
		const access = await getFightManagementAccess(locals.supabase, fightIdResult.data, user.id);
		if (!access) return fail(503, { message: 'Impossible de vérifier ce combat. Réessaie plus tard.', timestampTitle });
		if (!access.fight || !access.fight.published) return fail(404, { message: 'Combat introuvable.', timestampTitle });
		const approved = access.canManage;
		const now = new Date().toISOString();
		const { error: failure } = await locals.supabase.from('fight_timestamps').insert({
			fight_id: fightIdResult.data,
			author_id: user.id,
			title: parsed.data.title,
			label: parsed.data.label,
			seconds,
			status: approved ? 'approved' : 'pending',
			approved_at: approved ? now : null,
			approved_by: approved ? user.id : null
		});
		if (failure) {
			if (failure.message.includes('BANNED')) return fail(403, { message: 'Ton compte est suspendu.', timestampTitle });
			if (failure.message.includes('RATE_FIGHT'))
				return fail(429, {
					message: `Limite de ${MAX_TIMESTAMPS_PER_FIGHT} timecodes atteinte pour ce combat.`,
					timestampTitle
				});
			if (failure.message.includes('RATE_DAILY')) return fail(429, { message: `Limite de ${MAX_TIMESTAMPS_PER_DAY} timecodes atteinte pour aujourd’hui.`, timestampTitle });
			if (failure.message.includes('AUTH_REQUIRED')) return fail(401, { message: 'Connecte-toi pour ajouter un timecode.', timestampTitle });
			return fail(503, { message: 'Impossible d’enregistrer le timecode. Réessaie plus tard.', timestampTitle });
		}
		return {
			message: approved ? 'Timecode ajouté.' : 'Proposition envoyée. L’auteur du combat doit la valider.',
			timestampTitle
		};
	},
	approveTimestamp: async ({ locals, params, request }) => {
		const user = await locals.getUser();
		if (!user || !locals.supabase) return fail(401, { message: 'Connecte-toi pour gérer les timecodes.' });
		const parsed = timestampIdSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Timecode invalide.' });
		const access = await getFightManagementAccess(locals.supabase, params.id, user.id);
		if (!access) return fail(503, { message: 'Impossible de vérifier ce combat. Réessaie plus tard.' });
		if (!access.fight) return fail(404, { message: 'Combat introuvable.' });
		if (!access.canManage) return fail(403, { message: 'Seul l’auteur du combat peut valider les propositions.' });
		const { data, error: failure } = await locals.supabase.from('fight_timestamps').update({ status: 'approved', approved_at: new Date().toISOString(), approved_by: user.id }).eq('id', parsed.data.id).eq('fight_id', params.id).eq('status', 'pending').select('id');
		if (failure) return fail(503, { message: 'Impossible de valider ce timecode. Réessaie plus tard.' });
		if (!data?.length) return fail(404, { message: 'Proposition introuvable ou déjà traitée.' });
		return { message: 'Timecode validé.' };
	},
	deleteTimestamp: async ({ locals, params, request }) => {
		const user = await locals.getUser();
		if (!user || !locals.supabase) return fail(401, { message: 'Connecte-toi pour gérer les timecodes.' });
		const parsed = timestampIdSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Timecode invalide.' });
		const { data: marker, error: markerFailure } = await locals.supabase.from('fight_timestamps').select('id,author_id,status').eq('id', parsed.data.id).eq('fight_id', params.id).maybeSingle();
		if (markerFailure) return fail(503, { message: 'Impossible de vérifier ce timecode. Réessaie plus tard.' });
		if (!marker) return fail(404, { message: 'Timecode introuvable.' });
		const access = await getFightManagementAccess(locals.supabase, params.id, user.id);
		if (!access) return fail(503, { message: 'Impossible de vérifier ce combat. Réessaie plus tard.' });
		const ownPending = marker.author_id === user.id && marker.status === 'pending';
		if (!access.canManage && !ownPending) {
			return fail(403, {
				message: marker.status === 'approved' ? 'Seul l’auteur du combat peut supprimer ce timecode.' : 'Tu ne peux pas retirer cette proposition.'
			});
		}
		const { error: failure } = await locals.supabase.from('fight_timestamps').delete().eq('id', parsed.data.id).eq('fight_id', params.id);
		if (failure) return fail(503, { message: 'Impossible de supprimer ce timecode. Réessaie plus tard.' });
		const message = access.canManage && marker.status === 'pending' && marker.author_id !== user.id ? 'Proposition refusée.' : ownPending ? 'Proposition retirée.' : 'Timecode supprimé.';
		return { message };
	},
	moderateCapture: async ({ locals, request, params }) => {
		const db = await requireAdmin(locals);
		const parsed = z.object({ id: z.uuid(), reason: z.string().trim().min(3).max(300) }).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Indique un motif de 3 à 300 caractères.' });
		const { data, error: failure } = await db.rpc('moderate_capture', { p_capture: parsed.data.id, p_reason: parsed.data.reason, p_fight: params.id });
		if (failure || !data) return fail(409, { message: 'Retrait non confirmé.' });
		if (!(await removeStoragePaths(db, [data]))) return fail(503, { message: 'Capture retirée. Nettoyage en attente.' });
		return { message: 'Capture retirée et motif enregistré.' };
	},
	removeScreenshot: async ({ locals, params, request }) => {
		const user = await locals.getUser();
		const supabase = locals.supabase;
		if (!user || !supabase) return fail(401, { message: 'Connecte-toi pour gérer les captures.' });
		const parsed = timestampIdSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Capture invalide.' });
		const access = await getFightManagementAccess(supabase, params.id, user.id);
		if (!access) return fail(503, { message: 'Impossible de vérifier ce combat. Réessaie plus tard.' });
		if (access.fight?.author_id !== user.id) return fail(403, { message: 'Tu ne peux pas modifier les captures de ce combat.' });
		const screenshotBlock = scopeBlockMessage(locals.siteSettings, 'screenshots');
		if (screenshotBlock && !(await isAdmin(locals))) return fail(503, { message: screenshotBlock });
		const { error: failure } = await removeFightScreenshotRows(supabase, params.id, [parsed.data.id]);
		if (failure) return fail(503, { message: failure });
		return { message: 'Capture supprimée.' };
	}
};
