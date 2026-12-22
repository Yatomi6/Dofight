import { ADSENSE_CLIENT, ADSENSE_SLOT, ADSENSE_CMP_CERTIFIED } from '$app/env/private';
import { adsenseCmpCertified, adsenseEntryFromEnv, validAdsenseClient } from '#lib/support.js';
import { fail } from '@sveltejs/kit';
import { z } from 'zod';
import { PUBLIC_FIGHT_KINDS } from '#lib/catalogue.js';
import { CATALOGUE_IMAGE_ERROR, catalogueImageSchema } from '#lib/catalogueImages.js';
import { resetAllDungeonBadgesCache } from '#lib/server/badges.js';
import { listFightScreenshotPaths, removeStoragePaths } from '#lib/server/community.js';
import { requireAdmin } from '#lib/server/admin.js';
import { loadAdminData } from '#lib/server/adminData.js';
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

async function currentAdmin(locals: App.Locals) {
	const supabase = await requireAdmin(locals);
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
		const supabase = await requireAdmin(locals);
		const parsed = z.object({ id, published: z.enum(['true', 'false']) }).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Publication invalide.' });
		const { error: failure } = await supabase
			.from('fights')
			.update({ published: parsed.data.published === 'true' })
			.eq('id', parsed.data.id);
		if (failure) return fail(503, { message: 'Modification impossible. Réessaie plus tard.' });
		resetAllDungeonBadgesCache();
		return { message: parsed.data.published === 'true' ? 'Publication remise en ligne.' : 'Publication masquée.' };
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
		const { supabase, user } = await currentAdmin(locals);
		const parsed = z.object({ id: z.uuid(), status: z.enum(['resolved', 'dismissed']) }).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success || !user) return fail(400, { message: 'Signalement invalide.' });
		const { error: failure } = await supabase.from('fight_reports').update({ status: parsed.data.status, resolved_at: new Date().toISOString(), resolved_by: user.id }).eq('id', parsed.data.id);
		if (failure) return fail(503, { message: 'Traitement du signalement impossible. Réessaie plus tard.' });
		return { message: parsed.data.status === 'resolved' ? 'Signalement marqué comme traité.' : 'Signalement rejeté.' };
	},
	banUser: async ({ locals, request }) => {
		const { supabase, user } = await currentAdmin(locals);
		const parsed = z.object({ user_id: z.uuid(), reason: z.string().trim().max(500).default('') }).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success || !user) return fail(400, { message: 'Demande de suspension invalide.' });
		if (parsed.data.user_id === user.id) return fail(400, { message: 'Tu ne peux pas suspendre ton propre compte.' });
		const { error: failure } = await supabase.from('banned_users').upsert({ user_id: parsed.data.user_id, reason: parsed.data.reason, banned_by: user.id }, { onConflict: 'user_id' });
		if (failure) return fail(503, { message: 'Suspension impossible. Vérifie que le compte existe.' });
		return { message: 'Compte suspendu.' };
	},
	unbanUser: async ({ locals, request }) => {
		const supabase = await requireAdmin(locals);
		const parsed = z.object({ user_id: z.uuid() }).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Demande invalide.' });
		const { error: failure } = await supabase.from('banned_users').delete().eq('user_id', parsed.data.user_id);
		if (failure) return fail(503, { message: 'Réactivation impossible. Réessaie plus tard.' });
		return { message: 'Compte réactivé.' };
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
	},
	removeAdmin: async ({ locals, request }) => {
		const { supabase, user } = await currentAdmin(locals);
		const parsed = z.object({ user_id: z.uuid() }).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success || !user) return fail(400, { message: 'Compte invalide.' });
		if (parsed.data.user_id === user.id) return fail(400, { message: 'Tu ne peux pas retirer ton propre accès administrateur.' });
		const { error: failure } = await supabase.from('admin_users').delete().eq('id', parsed.data.user_id);
		if (failure) return fail(503, { message: 'Retrait impossible. Réessaie plus tard.' });
		return { message: 'Administrateur retiré.' };
	}
};
