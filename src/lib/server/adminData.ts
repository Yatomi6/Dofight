import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { listReferences } from './catalogue.js';
import { requireAdmin } from './admin.js';
import { listAdminSupportEntries } from './support.js';
import { SITE_SETTINGS_SELECT, siteSettingsFromRow } from './siteSettings.js';
import { auditRowLabel, formatAuditReference } from '../audit.js';

function first<T>(value: T | T[] | null | undefined): T | undefined {
	return Array.isArray(value) ? value[0] : (value ?? undefined);
}

const joined = <T extends z.ZodType>(schema: T) =>
	z
		.union([schema, z.array(schema)])
		.nullable()
		.optional();
const adminFightRowSchema = z.object({
	id: z.string(),
	author_id: z.string().nullable().optional(),
	published: z.boolean().nullable().optional(),
	created_at: z.string(),
	turns: z.coerce.number(),
	duration_seconds: z.coerce.number(),
	game_version: z.string().nullable().optional(),
	encounters: joined(z.object({ title: z.string(), level: z.coerce.number().catch(0) }))
});
const adminReportRowSchema = z.object({
	id: z.string(),
	fight_id: z.string(),
	reporter_id: z.string().nullable().optional(),
	reason: z.string(),
	reasons: z.array(z.string()).nullable().optional(),
	message: z.string().nullable().optional(),
	status: z.string(),
	created_at: z.string(),
	resolved_at: z.string().nullable().optional(),
	fights: joined(z.object({ published: z.boolean().nullable().optional(), encounters: joined(z.object({ title: z.string() })) }))
});
const adminUserRowSchema = z.object({
	id: z.string(),
	display_name: z.string().nullable().optional(),
	avatar_url: z.string().nullable().optional(),
	created_at: z.string(),
	publications: z.coerce.number().optional(),
	banned: z.boolean().nullable().optional(),
	ban_reason: z.string().nullable().optional(),
	admin: z.boolean().optional()
});
const adminAuditRowSchema = z.object({
	id: z.coerce.number(),
	admin_id: z.string().nullable().optional(),
	action: z.string(),
	table_name: z.string(),
	row_id: z.string().nullable().optional(),
	details: z.unknown().optional(),
	created_at: z.string()
});
const adminTabSchema = z.enum(['publications', 'reports', 'users', 'catalogue', 'support', 'admins', 'audit']);
const ADMIN_PAGE_SIZE = { publications: 100, reports: 100, audit: 100 } as const;
const UNAVAILABLE = 'L’administration est temporairement indisponible.';

function adminPageParam(raw: string | null) {
	const value = Number(raw ?? '1');
	return Number.isInteger(value) && value >= 1 ? Math.min(value, 10000) : 1;
}

type AdminQueryResponse = { data: unknown; error: { code?: string; message?: string } | null; count: number | null };

// Pagination générique : page demandée, repli sur la dernière page si PGRST103 ou page hors limites.
async function loadAdminPage<T>(requestedPage: number, size: number, fetchPage: (offset: number, limit: number) => PromiseLike<AdminQueryResponse>, schema: z.ZodType<T>): Promise<{ rows: T[]; total: number; page: number; totalPages: number }> {
	let page = Math.max(1, requestedPage);
	let response = await fetchPage((page - 1) * size, size);
	if (response.error?.code === 'PGRST103' && page > 1) {
		const firstPage = await fetchPage(0, size);
		if (firstPage.error) error(503, UNAVAILABLE);
		page = Math.max(1, Math.ceil((firstPage.count ?? 0) / size));
		response = page === 1 ? firstPage : await fetchPage((page - 1) * size, size);
	}
	if (response.error) error(503, UNAVAILABLE);
	let parsed = z.array(schema).safeParse(response.data ?? []);
	if (!parsed.success) error(503, UNAVAILABLE);
	const total = response.count ?? parsed.data.length;
	const totalPages = Math.max(1, Math.ceil(total / size));
	if (page > totalPages) {
		page = totalPages;
		response = await fetchPage((page - 1) * size, size);
		if (response.error) error(503, UNAVAILABLE);
		parsed = z.array(schema).safeParse(response.data ?? []);
		if (!parsed.success) error(503, UNAVAILABLE);
	}
	return { rows: parsed.data, total, page, totalPages };
}

const OPEN_REPORTS_PAGE_SIZE = 1000;

// Compte tous les signalements ouverts par combat, quelle que soit la page de signalements affichée.
export async function countOpenReportsByFight(supabase: NonNullable<App.Locals['supabase']>): Promise<Map<string, number>> {
	const counts = new Map<string, number>();
	for (let offset = 0; ; offset += OPEN_REPORTS_PAGE_SIZE) {
		const { data, error: failure } = await supabase
			.from('fight_reports')
			.select('fight_id')
			.eq('status', 'open')
			.order('id', { ascending: true })
			.range(offset, offset + OPEN_REPORTS_PAGE_SIZE - 1);
		if (failure) error(503, UNAVAILABLE);
		const parsed = z.array(z.object({ fight_id: z.string() })).safeParse(data ?? []);
		if (!parsed.success) error(503, UNAVAILABLE);
		for (const row of parsed.data) counts.set(row.fight_id, (counts.get(row.fight_id) ?? 0) + 1);
		if (parsed.data.length < OPEN_REPORTS_PAGE_SIZE) break;
	}
	return counts;
}

export async function loadAdminData(locals: App.Locals, url: URL) {
	const supabase = await requireAdmin(locals);
	const tabParsed = adminTabSchema.safeParse(url.searchParams.get('tab'));
	const tab = tabParsed.success ? tabParsed.data : 'publications';
	const [references, fightsPage, reportsPage, openReportsByFight, usersResult, adminsResult, auditPage, supportEntries, siteSettingsResult] = await Promise.all([
		listReferences(supabase),
		loadAdminPage(
			adminPageParam(url.searchParams.get('pubPage')),
			ADMIN_PAGE_SIZE.publications,
			(offset, limit) =>
				supabase
					.from('fights')
					.select('id,author_id,published,created_at,turns,duration_seconds,game_version,encounters(title,level)', {
						count: 'exact'
					})
					.order('created_at', { ascending: false })
					.order('id', { ascending: true })
					.range(offset, offset + limit - 1),
			adminFightRowSchema
		),
		loadAdminPage(
			adminPageParam(url.searchParams.get('reportPage')),
			ADMIN_PAGE_SIZE.reports,
			(offset, limit) =>
				supabase
					.from('fight_reports')
					.select('id,fight_id,reporter_id,reason,reasons,message,status,created_at,resolved_at,fights(published,encounters(title))', { count: 'exact' })
					.order('created_at', { ascending: false })
					.order('id', { ascending: true })
					.range(offset, offset + limit - 1),
			adminReportRowSchema
		),
		countOpenReportsByFight(supabase),
		supabase.rpc('admin_list_users'),
		supabase.from('admin_users').select('id').order('id'),
		loadAdminPage(
			adminPageParam(url.searchParams.get('auditPage')),
			ADMIN_PAGE_SIZE.audit,
			(offset, limit) =>
				supabase
					.from('admin_audit_log')
					.select('id,admin_id,action,table_name,row_id,details,created_at', { count: 'exact' })
					.order('created_at', { ascending: false })
					.order('id', { ascending: false })
					.range(offset, offset + limit - 1),
			adminAuditRowSchema
		),
		listAdminSupportEntries(supabase),
		supabase.from('site_settings').select(SITE_SETTINGS_SELECT).eq('id', true).maybeSingle()
	]);
	if (usersResult.error || adminsResult.error || siteSettingsResult.error) error(503, UNAVAILABLE);
	const parsedUsers = z.array(adminUserRowSchema).safeParse(usersResult.data ?? []);
	const parsedAdmins = z.array(z.object({ id: z.string() })).safeParse(adminsResult.data ?? []);
	if (!parsedUsers.success || !parsedAdmins.success) error(503, UNAVAILABLE);
	const users = parsedUsers.data.map((user) => ({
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
	const auditLabels = new Map<string, Map<string, string>>([
		['encounters', new Map(references.encounters.map((entry) => [entry.id, entry.title]))],
		['classes', new Map(references.classes.map((entry) => [entry.id, entry.name]))],
		['bosses', new Map(references.bosses.map((entry) => [entry.id, entry.name]))],
		['achievements', new Map(references.achievements.map((entry) => [entry.id, entry.name]))],
		['support_entries', new Map(supportEntries.map((entry) => [entry.id, entry.title]))]
	]);
	const avatarByUser = new Map(users.map((user) => [user.id, user.avatarUrl]));
	const publications = fightsPage.rows.map((row) => {
		const encounter = first(row.encounters);
		const authorId = row.author_id ?? null;
		return {
			id: row.id,
			title: encounter?.title ?? 'Combat',
			level: encounter?.level ?? 0,
			authorId,
			authorName: authorId ? (profileNames.get(authorId) ?? 'Auteur sans pseudo') : 'Dofight',
			authorAvatarUrl: authorId ? (avatarByUser.get(authorId) ?? null) : null,
			published: Boolean(row.published),
			turns: row.turns,
			durationSeconds: row.duration_seconds,
			gameVersion: row.game_version ?? null,
			createdAt: row.created_at
		};
	});
	const auditLookups = {
		users: userLabels,
		publications: new Map(publications.map((entry) => [entry.id, entry.title])),
		references: auditLabels
	};
	const reports = reportsPage.rows.map((row) => {
		const fight = first(row.fights);
		const encounter = first(fight?.encounters);
		return {
			id: row.id,
			fightId: row.fight_id,
			fightTitle: encounter?.title ?? 'Combat',
			fightPublished: Boolean(fight?.published),
			reporterId: row.reporter_id ?? null,
			reporterName: row.reporter_id ? (userLabels.get(row.reporter_id) ?? 'Compte supprimé') : 'Compte supprimé',
			reporterAvatarUrl: row.reporter_id ? (avatarByUser.get(row.reporter_id) ?? null) : null,
			reason: row.reason,
			reasons: row.reasons?.length ? row.reasons : [row.reason],
			message: row.message ?? '',
			status: row.status,
			createdAt: row.created_at,
			resolvedAt: row.resolved_at ?? null
		};
	});
	return {
		...references,
		tab,
		publications: publications.map((publication) => ({
			...publication,
			openReports: openReportsByFight.get(publication.id) ?? 0
		})),
		publicationsTotal: fightsPage.total,
		publicationsPage: fightsPage.page,
		publicationsTotalPages: fightsPage.totalPages,
		reports,
		reportsTotal: reportsPage.total,
		reportsPage: reportsPage.page,
		reportsTotalPages: reportsPage.totalPages,
		users,
		admins: parsedAdmins.data.map((row) => ({
			id: row.id,
			name: userLabels.get(row.id) ?? 'Administrateur sans profil',
			avatarUrl: avatarByUser.get(row.id) ?? null
		})),
		supportEntries,
		siteSettings: siteSettingsFromRow(siteSettingsResult.data),
		audit: auditPage.rows.map((row) => {
			const rowId = row.row_id ?? '';
			return {
				id: row.id,
				adminId: row.admin_id ?? null,
				adminName: row.admin_id ? (userLabels.get(row.admin_id) ?? formatAuditReference(row.admin_id)) : 'Système',
				adminAvatarUrl: row.admin_id ? (avatarByUser.get(row.admin_id) ?? null) : null,
				action: row.action,
				tableName: row.table_name,
				rowLabel: auditRowLabel(row.table_name, rowId, auditLookups),
				details: row.details ?? {},
				createdAt: row.created_at
			};
		}),
		auditTotal: auditPage.total,
		auditPage: auditPage.page,
		auditTotalPages: auditPage.totalPages,
		openReports: [...openReportsByFight.values()].reduce((total, count) => total + count, 0)
	};
}
