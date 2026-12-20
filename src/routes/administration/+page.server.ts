import { error, fail } from '@sveltejs/kit';
import { z } from 'zod';
import { PUBLIC_FIGHT_KINDS } from '#lib/catalogue.js';
import { listReferences } from '#lib/server/catalogue.js';
import { listFightScreenshotPaths, removeStoragePaths } from '#lib/server/community.js';
import { requireAdmin } from '#lib/server/admin.js';
import { deleteSupportEntry, listAdminSupportEntries, saveSupportEntry } from '#lib/server/support.js';
import type { Actions, PageServerLoad } from './$types';

const id = z.string().regex(/^[a-z0-9-]+$/).max(100);
const publicKind = PUBLIC_FIGHT_KINDS[0];
const name = z.string().trim().min(1).max(80);
const image = z.string().trim().max(500).refine((value) => value === '' || /^https?:\/\//i.test(value), 'URL d’image invalide.');
const table = z.enum(['classes', 'encounters', 'bosses', 'achievements']);
const input = z.discriminatedUnion('table', [
	z.object({ table: z.literal('classes'), id, name, image }),
	z.object({ table: z.literal('encounters'), id, name: z.string().trim().min(1).max(160), level: z.coerce.number().int().min(1).max(200) }),
	z.object({ table: z.literal('bosses'), id, name: z.string().trim().min(1).max(160), encounter_id: id, image }),
	z.object({ table: z.literal('achievements'), id, name: z.string().trim().min(1).max(160), encounter_id: id, image })
]);

function first<T>(value: T | T[] | null | undefined): T | undefined {
	return Array.isArray(value) ? value[0] : value ?? undefined;
}

export const load: PageServerLoad = async ({ locals }) => {
	const supabase = await requireAdmin(locals);
	const [references, fightsResult, reportsResult, usersResult, adminsResult, auditResult, supportEntries] = await Promise.all([
		listReferences(supabase),
		supabase.from('fights')
			.select('id,author_id,published,created_at,turns,duration_seconds,game_version,encounters(title,level)')
			.order('created_at', { ascending: false }).limit(500),
		supabase.from('fight_reports')
			.select('id,fight_id,reporter_id,reason,reasons,message,status,created_at,resolved_at,fights(published,encounters(title))')
			.order('created_at', { ascending: false }).limit(300),
		supabase.rpc('admin_list_users'),
		supabase.from('admin_users').select('id').order('id'),
		supabase.from('admin_audit_log').select('id,admin_id,action,table_name,row_id,details,created_at').order('created_at', { ascending: false }).limit(150),
		listAdminSupportEntries(supabase)
	]);
	if ([fightsResult, reportsResult, usersResult, adminsResult, auditResult].some((result) => result.error)) {
		error(503, 'L’administration est temporairement indisponible.');
	}
	type AdminUserRow = { id: string; display_name: string | null; avatar_url: string | null; created_at: string; publications: number; banned: boolean; ban_reason: string | null; admin: boolean };
	const users = ((usersResult.data ?? []) as AdminUserRow[]).map((user) => ({
		id: user.id,
		displayName: user.display_name ?? '',
		avatarUrl: user.avatar_url ?? null,
		createdAt: user.created_at,
		publications: Number(user.publications ?? 0),
		banned: user.banned ? { reason: user.ban_reason ?? '' } : null,
		admin: Boolean(user.admin)
	}));
	const profileNames = new Map(users.filter((user) => user.displayName).map((user) => [user.id, user.displayName]));
	const userLabels = new Map(users.map((user) => [user.id, user.displayName || user.id]));
	const avatarByUser = new Map(users.map((user) => [user.id, user.avatarUrl]));
	const publications = ((fightsResult.data ?? []) as Record<string, unknown>[]).map((row) => {
		const encounter = first(row.encounters as { title?: string; level?: number } | { title?: string; level?: number }[] | null);
		const authorId = (row.author_id as string | null) ?? null;
		return {
			id: String(row.id),
			title: encounter?.title ?? 'Combat',
			level: encounter?.level ?? 0,
			authorId,
			authorName: authorId ? (profileNames.get(authorId) ?? 'Auteur sans pseudo') : 'Dofight',
			authorAvatarUrl: authorId ? (avatarByUser.get(authorId) ?? null) : null,
			published: Boolean(row.published),
			turns: Number(row.turns ?? 0),
			durationSeconds: Number(row.duration_seconds ?? 0),
			gameVersion: row.game_version ? String(row.game_version) : null,
			createdAt: String(row.created_at)
		};
	});
	const openReportsByFight = new Map<string, number>();
	const reports = ((reportsResult.data ?? []) as Record<string, unknown>[]).map((row) => {
		const fight = first(row.fights as { published?: boolean; encounters?: { title?: string } | { title?: string }[] } | { published?: boolean; encounters?: { title?: string } | { title?: string }[] }[] | null);
		const encounter = first(fight?.encounters);
		const status = String(row.status);
		if (status === 'open') openReportsByFight.set(String(row.fight_id), (openReportsByFight.get(String(row.fight_id)) ?? 0) + 1);
		return {
			id: String(row.id),
			fightId: String(row.fight_id),
			fightTitle: encounter?.title ?? 'Combat',
			fightPublished: Boolean(fight?.published),
			reporterId: (row.reporter_id as string | null) ?? null,
			reporterName: row.reporter_id ? (userLabels.get(String(row.reporter_id)) ?? 'Compte supprimé') : 'Compte supprimé',
			reporterAvatarUrl: row.reporter_id ? (avatarByUser.get(String(row.reporter_id)) ?? null) : null,
			reason: String(row.reason),
			reasons: Array.isArray(row.reasons) && row.reasons.length
				? row.reasons.map((value) => String(value))
				: [String(row.reason)],
			message: String(row.message ?? ''),
			status,
			createdAt: String(row.created_at),
			resolvedAt: row.resolved_at ? String(row.resolved_at) : null
		};
	});
	return {
		...references,
		publications: publications.map((publication) => ({ ...publication, openReports: openReportsByFight.get(publication.id) ?? 0 })),
		reports,
		users,
		admins: ((adminsResult.data ?? []) as { id: string }[]).map((row) => ({ id: row.id, name: userLabels.get(row.id) ?? 'Administrateur sans profil', avatarUrl: avatarByUser.get(row.id) ?? null })),
		supportEntries,
		audit: ((auditResult.data ?? []) as Record<string, unknown>[]).map((row) => ({
			id: Number(row.id),
			adminId: (row.admin_id as string | null) ?? null,
			adminName: row.admin_id ? (userLabels.get(String(row.admin_id)) ?? String(row.admin_id)) : 'Système',
			adminAvatarUrl: row.admin_id ? (avatarByUser.get(String(row.admin_id)) ?? null) : null,
			action: String(row.action),
			tableName: String(row.table_name),
			rowId: row.row_id ? String(row.row_id) : '',
			details: row.details ?? {},
			createdAt: String(row.created_at)
		})),
		openReports: reports.filter((report) => report.status === 'open').length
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
		if (!parsed.success) return fail(400, { message: 'Vérifie les champs du formulaire.' });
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
		const { error: failure } = await supabase.from('fights')
			.update({ published: parsed.data.published === 'true' })
			.eq('id', parsed.data.id);
		if (failure) return fail(503, { message: 'Modification impossible. Réessaie plus tard.' });
		return { message: parsed.data.published === 'true' ? 'Publication remise en ligne.' : 'Publication masquée.' };
	},
	deleteFight: async ({ locals, request }) => {
		const supabase = await requireAdmin(locals);
		const parsed = z.object({ id }).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Publication invalide.' });
		const paths = await listFightScreenshotPaths(supabase, [parsed.data.id]);
		const { error: failure } = await supabase.from('fights').delete().eq('id', parsed.data.id);
		if (failure) return fail(503, { message: 'Suppression impossible. Réessaie plus tard.' });
		await removeStoragePaths(supabase, paths);
		return { message: 'Publication supprimée.' };
	},
	resolveReport: async ({ locals, request }) => {
		const { supabase, user } = await currentAdmin(locals);
		const parsed = z.object({ id: z.uuid(), status: z.enum(['resolved', 'dismissed']) }).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success || !user) return fail(400, { message: 'Signalement invalide.' });
		const { error: failure } = await supabase.from('fight_reports')
			.update({ status: parsed.data.status, resolved_at: new Date().toISOString(), resolved_by: user.id })
			.eq('id', parsed.data.id);
		if (failure) return fail(503, { message: 'Traitement du signalement impossible. Réessaie plus tard.' });
		return { message: parsed.data.status === 'resolved' ? 'Signalement marqué comme traité.' : 'Signalement rejeté.' };
	},
	banUser: async ({ locals, request }) => {
		const { supabase, user } = await currentAdmin(locals);
		const parsed = z.object({ user_id: z.uuid(), reason: z.string().trim().max(500).default('') }).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success || !user) return fail(400, { message: 'Demande de suspension invalide.' });
		if (parsed.data.user_id === user.id) return fail(400, { message: 'Tu ne peux pas suspendre ton propre compte.' });
		const { error: failure } = await supabase.from('banned_users')
			.upsert({ user_id: parsed.data.user_id, reason: parsed.data.reason, banned_by: user.id }, { onConflict: 'user_id' });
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
