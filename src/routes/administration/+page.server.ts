import { ADSENSE_CLIENT, ADSENSE_SLOT, ADSENSE_CMP_CERTIFIED } from '$app/env/private';
import { adsenseCmpCertified, adsenseEntryFromEnv, validAdsenseClient } from '#lib/support.js';
import { fail } from '@sveltejs/kit';
import { z } from 'zod';
import { PUBLIC_FIGHT_KINDS } from '#lib/catalogue.js';
import { CATALOGUE_IMAGE_ERROR, catalogueImageSchema } from '#lib/catalogueImages.js';
import { resetAllDungeonBadgesCache } from '#lib/server/badges.js';
import { listFightScreenshotPaths, removeStoragePaths } from '#lib/server/community.js';
import { requireAdmin, requireModerator } from '#lib/server/admin.js';
import { loadAdminData } from '#lib/server/adminData.js';
import { fetchOpenReport, moderationErrorMessage } from '#lib/server/moderation.js';
import { deleteSupportEntry, saveSupportEntry } from '#lib/server/support.js';
import type { Actions, PageServerLoad } from './$types';

const id = z
	.string()
	.regex(/^[a-z0-9-]+$/)
	.max(100);
const publicKind = PUBLIC_FIGHT_KINDS[0];
const name = z.string().trim().min(1).max(80);
const image = catalogueImageSchema;
const table = z.enum(['classes', 'encounters', 'bosses', 'achievements']);
const siteSettingsInput = z.object({
	global_message: z.string().trim().max(500),
	maintenance_mode: z.enum(['normal', 'read_only', 'full']),
	suspend_signups: z.boolean(),
	suspend_publications: z.boolean(),
	suspend_screenshots: z.boolean(),
	suspend_ads: z.boolean()
});
const input = z.discriminatedUnion('table', [
	z.object({ table: z.literal('classes'), id, name, image }),
	z.object({
		table: z.literal('encounters'),
		id,
		name: z.string().trim().min(1).max(160),
		level: z.coerce.number().int().min(1).max(200)
	}),
	z.object({ table: z.literal('bosses'), id, name: z.string().trim().min(1).max(160), encounter_id: id, image }),
	z.object({ table: z.literal('achievements'), id, name: z.string().trim().min(1).max(160), encounter_id: id, image })
]);

const reasonSchema = z.string().trim().min(3).max(500);
const staffReasonsInput = z.object({
	user_id: z.uuid(),
	reason: reasonSchema
});

export const load: PageServerLoad = async ({ locals, url }) => {
	const data = await loadAdminData(locals, url);
	const slots = data.supportEntries.filter((entry) => entry.active && entry.adsenseClient && entry.adsenseSlot);
	const client = validAdsenseClient(ADSENSE_CLIENT);
	return {
		...data,
		adsenseStatus: {
			verification: Boolean(client),
			slot: slots.length > 0 || Boolean(adsenseEntryFromEnv(client, ADSENSE_SLOT)),
			differentClient: Boolean(client && slots.some((entry) => entry.adsenseClient !== client)),
			cmp: adsenseCmpCertified(ADSENSE_CMP_CERTIFIED)
		}
	};
};

async function currentModerator(locals: App.Locals) {
	const supabase = await requireModerator(locals);
	const user = await locals.getUser();
	return { supabase, user };
}

export const actions: Actions = {
	save: async ({ locals, request }) => {
		const supabase = await requireAdmin(locals);
		const parsed = input.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) {
			const imageInvalid = parsed.error.issues.some((issue) => issue.path[0] === 'image');
			return fail(400, { message: imageInvalid ? CATALOGUE_IMAGE_ERROR : 'Vérifie les champs du formulaire.' });
		}
		const { table: target, ...fields } = parsed.data;
		let row: Record<string, unknown> = 'image' in parsed.data ? { ...fields, image: parsed.data.image || null } : fields;
		if (parsed.data.table === 'encounters') {
			const { id, name, level } = parsed.data;
			const { data: existing } = await supabase.from('encounters').select('kind').eq('id', id).maybeSingle();
			if (existing && existing.kind !== publicKind) return fail(409, { message: 'Cette entrée n’est pas un donjon.' });
			row = { id, title: name, kind: publicKind, level };
		}
		const { error: failure } = await supabase.from(target).upsert(row);
		if (failure) return fail(400, { message: 'Enregistrement impossible. Vérifie les valeurs et les références.' });
		return { message: 'Entrée enregistrée.' };
	},
	remove: async ({ locals, request }) => {
		const supabase = await requireAdmin(locals);
		const parsed = z.object({ table, id }).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Entrée invalide.' });
		if (parsed.data.table === 'encounters') {
			const { data: existing } = await supabase.from('encounters').select('kind').eq('id', parsed.data.id).maybeSingle();
			if (existing && existing.kind !== publicKind) return fail(409, { message: 'Cette entrée n’est pas un donjon.' });
		}
		const { error: failure } = await supabase.from(parsed.data.table).delete().eq('id', parsed.data.id);
		if (failure) return fail(409, { message: 'Suppression impossible. Cette entrée est peut-être utilisée par un combat.' });
		return { message: 'Entrée supprimée.' };
	},
	moderate: async ({ locals, request }) => {
		const supabase = await requireModerator(locals);
		const parsed = z.object({ id, published: z.enum(['true', 'false']), reason: z.string().trim().max(500).optional() }).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Publication invalide.' });
		const published = parsed.data.published === 'true';
		const { error: failure } = await supabase.rpc('moderate_fight', {
			p_fight_id: parsed.data.id,
			p_published: published,
			p_reason: parsed.data.reason || 'Décision de modération depuis le tableau de bord.'
		});
		if (failure) return fail(failure.message?.includes('NOT_FOUND') ? 404 : 503, { message: moderationErrorMessage(failure, 'Modification impossible. Réessaie plus tard.') });
		resetAllDungeonBadgesCache();
		return { message: published ? 'Publication remise en ligne.' : 'Publication masquée.' };
	},
	deleteFight: async ({ locals, request }) => {
		const supabase = await requireAdmin(locals);
		const parsed = z.object({ id }).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Publication invalide.' });
		const paths = await listFightScreenshotPaths(supabase, [parsed.data.id]);
		const { data: deleted, error: failure } = await supabase.from('fights').delete().eq('id', parsed.data.id).select('id');
		if (failure) return fail(503, { message: 'Suppression impossible. Réessaie plus tard.' });
		if (!deleted?.length) return fail(404, { message: 'Publication introuvable.' });
		resetAllDungeonBadgesCache();
		if (!(await removeStoragePaths(supabase, paths))) return fail(503, { message: 'Publication retirée. Nettoyage en attente.' });
		return { message: 'Publication supprimée.' };
	},
	resolveReport: async ({ locals, request }) => {
		const { supabase, user } = await currentModerator(locals);
		const parsed = z.object({ id: z.uuid(), status: z.enum(['resolved', 'dismissed']) }).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success || !user) return fail(400, { message: 'Signalement invalide.' });
		const { error: failure } = await supabase.from('fight_reports').update({ status: parsed.data.status, resolved_at: new Date().toISOString(), resolved_by: user.id }).eq('id', parsed.data.id);
		if (failure) return fail(503, { message: 'Traitement du signalement impossible. Réessaie plus tard.' });
		return { message: parsed.data.status === 'resolved' ? 'Signalement marqué comme traité.' : 'Signalement rejeté.' };
	},
	removeReportedContent: async ({ locals, request }) => {
		const { supabase, user } = await currentModerator(locals);
		if (!user) return fail(401, { message: 'Connecte-toi pour continuer.' });
		const parsed = z.object({ id: z.uuid(), reason: z.string().trim().max(500).optional() }).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Signalement invalide.' });
		const fetched = await fetchOpenReport(supabase, parsed.data.id);
		if (fetched.error) return fail(503, { message: 'Signalement temporairement indisponible. Réessaie plus tard.' });
		if (!fetched.report) return fail(404, { message: 'Signalement introuvable.' });
		const report = fetched.report;
		const targetType = report.target_type || 'fight';
		const targetId = report.target_id || '';
		const reason = parsed.data.reason || 'Contenu retiré après signalement.';
		let cleanupPending = false;
		if (targetType === 'fight' || targetType === 'record') {
			const { error: failure } = await supabase.rpc('moderate_fight', { p_fight_id: report.fight_id || targetId, p_published: false, p_reason: reason });
			if (failure) return fail(failure.message?.includes('NOT_FOUND') ? 404 : 503, { message: moderationErrorMessage(failure, 'Retrait impossible. Réessaie plus tard.') });
			resetAllDungeonBadgesCache();
		} else if (targetType === 'screenshot') {
			let fightId = report.fight_id ?? null;
			if (!fightId) {
				const screenshot = await supabase.from('fight_screenshots').select('fight_id').eq('id', targetId).maybeSingle();
				if (screenshot.error) return fail(503, { message: 'Retrait impossible. Réessaie plus tard.' });
				fightId = (screenshot.data as { fight_id?: string } | null)?.fight_id ?? null;
			}
			if (!fightId) return fail(404, { message: 'Capture introuvable.' });
			const { data: path, error: failure } = await supabase.rpc('moderate_capture', { p_fight: fightId, p_capture: targetId, p_reason: reason });
			if (failure || typeof path !== 'string') return fail(409, { message: moderationErrorMessage(failure, 'Retrait non confirmé.') });
			if (!(await removeStoragePaths(supabase, [path]))) cleanupPending = true;
		} else if (targetType === 'guide_entry') {
			const { data: deleted, error: failure } = await supabase.from('guide_entries').delete().eq('id', targetId).select('id');
			if (failure) return fail(503, { message: 'Retrait impossible. Réessaie plus tard.' });
			if (!deleted?.length) return fail(404, { message: 'Contribution introuvable.' });
		} else if (targetType === 'timestamp') {
			const { data: deleted, error: failure } = await supabase.from('fight_timestamps').delete().eq('id', targetId).select('id');
			if (failure) return fail(503, { message: 'Retrait impossible. Réessaie plus tard.' });
			if (!deleted?.length) return fail(404, { message: 'Timecode introuvable.' });
		} else if (targetType === 'profile') {
			return fail(400, { message: 'Un profil ne se retire pas depuis un signalement : applique un avertissement ou une suspension.' });
		} else {
			return fail(400, { message: 'Ce type de contenu ne peut pas être retiré automatiquement.' });
		}
		const now = new Date().toISOString();
		const { error: resolveFailure } = await supabase.from('fight_reports').update({ status: 'resolved', resolved_at: now, resolved_by: user.id }).eq('status', 'open').eq('target_type', targetType).eq('target_id', targetId);
		if (resolveFailure) return fail(503, { message: 'Contenu retiré. Le statut des signalements n’a pas pu être mis à jour.' });
		if (cleanupPending) return fail(503, { message: 'Contenu retiré. Nettoyage en attente.' });
		return { message: 'Contenu retiré et signalements associés traités.' };
	},
	banUser: async ({ locals, request }) => {
		const supabase = await requireAdmin(locals);
		const parsed = staffReasonsInput.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Indique un motif de 3 à 500 caractères.' });
		const { error: failure } = await supabase.rpc('moderate_ban_user', { p_user_id: parsed.data.user_id, p_reason: parsed.data.reason });
		if (failure) return fail(failure.message?.includes('SELF_MODERATION') ? 400 : 503, { message: moderationErrorMessage(failure, 'Suspension impossible. Vérifie que le compte existe.') });
		return { message: 'Compte banni définitivement.' };
	},
	unbanUser: async ({ locals, request }) => {
		const supabase = await requireAdmin(locals);
		const parsed = z.object({ user_id: z.uuid() }).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Demande invalide.' });
		const { error: failure } = await supabase.rpc('moderate_lift_user', { p_user_id: parsed.data.user_id, p_reason: 'Levée par l’administration.' });
		if (failure) return fail(failure.message?.includes('NOT_SUSPENDED') ? 404 : 503, { message: moderationErrorMessage(failure, 'Réactivation impossible. Réessaie plus tard.') });
		return { message: 'Compte réactivé.' };
	},
	warnUser: async ({ locals, request }) => {
		const supabase = await requireModerator(locals);
		const parsed = staffReasonsInput.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Indique un motif de 3 à 500 caractères.' });
		const { error: failure } = await supabase.rpc('moderate_warn_user', { p_user_id: parsed.data.user_id, p_reason: parsed.data.reason });
		if (failure) return fail(failure.message?.includes('SELF_MODERATION') ? 400 : 503, { message: moderationErrorMessage(failure, 'Avertissement impossible. Réessaie plus tard.') });
		return { message: 'Avertissement enregistré.' };
	},
	suspendUser: async ({ locals, request }) => {
		const supabase = await requireModerator(locals);
		const parsed = z.object({ user_id: z.uuid(), reason: reasonSchema, days: z.coerce.number().int().min(1).max(365) }).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Indique un motif de 3 à 500 caractères et une durée de 1 à 365 jours.' });
		const { error: failure } = await supabase.rpc('moderate_suspend_user', {
			p_user_id: parsed.data.user_id,
			p_reason: parsed.data.reason,
			p_days: parsed.data.days
		});
		if (failure) return fail(failure.message?.includes('SELF_MODERATION') ? 400 : 503, { message: moderationErrorMessage(failure, 'Suspension impossible. Réessaie plus tard.') });
		return { message: `Compte suspendu pour ${parsed.data.days} jour${parsed.data.days === 1 ? '' : 's'}.` };
	},
	liftSanction: async ({ locals, request }) => {
		const supabase = await requireModerator(locals);
		const parsed = z.object({ user_id: z.uuid(), reason: z.string().trim().max(500).optional() }).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Demande invalide.' });
		const { error: failure } = await supabase.rpc('moderate_lift_user', { p_user_id: parsed.data.user_id, p_reason: parsed.data.reason || '' });
		if (failure) return fail(failure.message?.includes('NOT_SUSPENDED') ? 404 : 503, { message: moderationErrorMessage(failure, 'Levée impossible. Réessaie plus tard.') });
		return { message: 'Suspension levée.' };
	},
	resolveRemovalRequest: async ({ locals, request }) => {
		const { supabase, user } = await currentModerator(locals);
		if (!user) return fail(401, { message: 'Connecte-toi pour continuer.' });
		const parsed = z
			.object({
				id: z.uuid(),
				status: z.enum(['resolved', 'dismissed']),
				note: z.string().trim().max(1000).optional()
			})
			.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Demande de retrait invalide.' });
		const { data: updated, error: failure } = await supabase
			.from('removal_requests')
			.update({
				status: parsed.data.status,
				handled_at: new Date().toISOString(),
				handled_by: user.id,
				handling_note: parsed.data.note ?? ''
			})
			.eq('id', parsed.data.id)
			.select('id');
		if (failure) return fail(503, { message: 'Traitement de la demande impossible. Réessaie plus tard.' });
		if (!updated?.length) return fail(404, { message: 'Demande introuvable.' });
		return { message: parsed.data.status === 'resolved' ? 'Demande de retrait marquée comme traitée.' : 'Demande de retrait rejetée.' };
	},
	addAdmin: async ({ locals, request }) => {
		const supabase = await requireAdmin(locals);
		const parsed = z.object({ user_id: z.uuid() }).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Compte invalide.' });
		const { error: failure } = await supabase.from('admin_users').insert({ id: parsed.data.user_id });
		if (failure) {
			if (failure.code === '23505') return fail(409, { message: 'Ce compte est déjà administrateur.' });
			return fail(503, { message: 'Ajout impossible. Le compte doit exister.' });
		}
		return { message: 'Administrateur ajouté.' };
	},
	removeAdmin: async ({ locals, request }) => {
		const { supabase, user } = await (async () => {
			const db = await requireAdmin(locals);
			return { supabase: db, user: await locals.getUser() };
		})();
		const parsed = z.object({ user_id: z.uuid() }).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success || !user) return fail(400, { message: 'Compte invalide.' });
		if (parsed.data.user_id === user.id) return fail(400, { message: 'Tu ne peux pas retirer ton propre accès administrateur.' });
		const { error: failure } = await supabase.from('admin_users').delete().eq('id', parsed.data.user_id);
		if (failure) return fail(503, { message: 'Retrait impossible. Réessaie plus tard.' });
		return { message: 'Administrateur retiré.' };
	},
	addModerator: async ({ locals, request }) => {
		const supabase = await requireAdmin(locals);
		const parsed = z.object({ user_id: z.uuid() }).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Compte invalide.' });
		const { error: failure } = await supabase.from('moderator_users').insert({ id: parsed.data.user_id });
		if (failure) {
			if (failure.code === '23505') return fail(409, { message: 'Ce compte est déjà modérateur.' });
			return fail(503, { message: 'Ajout impossible. Le compte doit exister.' });
		}
		return { message: 'Modérateur ajouté.' };
	},
	removeModerator: async ({ locals, request }) => {
		const supabase = await requireAdmin(locals);
		const parsed = z.object({ user_id: z.uuid() }).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Compte invalide.' });
		const { error: failure } = await supabase.from('moderator_users').delete().eq('id', parsed.data.user_id);
		if (failure) return fail(503, { message: 'Retrait impossible. Réessaie plus tard.' });
		return { message: 'Modérateur retiré.' };
	},
	saveSupport: async ({ locals, request }) => {
		const supabase = await requireAdmin(locals);
		const result = await saveSupportEntry(supabase, Object.fromEntries(await request.formData()));
		if (!result.ok) return fail(result.status, { message: result.message });
		return { message: result.message };
	},
	removeSupport: async ({ locals, request }) => {
		const supabase = await requireAdmin(locals);
		const values = Object.fromEntries(await request.formData());
		const result = await deleteSupportEntry(supabase, typeof values.id === 'string' ? values.id : '');
		if (!result.ok) return fail(result.status, { message: result.message });
		return { message: result.message };
	},
	saveSiteSettings: async ({ locals, request }) => {
		const supabase = await requireAdmin(locals);
		const form = await request.formData();
		const parsed = siteSettingsInput.safeParse({
			global_message: String(form.get('message') ?? ''),
			maintenance_mode: String(form.get('mode') ?? 'normal'),
			suspend_signups: form.get('suspendSignups') === 'on',
			suspend_publications: form.get('suspendPublications') === 'on',
			suspend_screenshots: form.get('suspendScreenshots') === 'on',
			suspend_ads: form.get('suspendAds') === 'on'
		});
		if (!parsed.success) return fail(400, { message: 'Vérifie le message (500 caractères maximum) et le mode choisi.' });
		const { error: failure } = await supabase.from('site_settings').update(parsed.data).eq('id', true);
		if (failure) return fail(503, { message: 'Enregistrement des réglages impossible. Réessaie plus tard.' });
		return { message: 'Réglages du site enregistrés.' };
	}
};
