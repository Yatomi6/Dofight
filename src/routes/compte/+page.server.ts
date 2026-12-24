import { error, fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { fightKinds, isPublicFightKind } from '#lib/catalogue.js';
import { MAX_PROFILE_BIO, MAX_PROFILE_LINKS, avatarUrlFromUser, parseProfileLinks, readProfileForm, suggestedDisplayName } from '#lib/profile.js';
import { oauthProviderLabel } from '#lib/auth.js';
import { attachFightBadges, getAllDungeonBadges, resetAllDungeonBadgesCache } from '#lib/server/badges.js';
import { listFavoriteFights } from '#lib/server/catalogue.js';
import { listFightScreenshotPaths, listUserFavoriteRows, removeStoragePaths } from '#lib/server/community.js';
import { countUnreadNotifications, listFollowedAuthors, listUserNotifications } from '#lib/server/follows.js';
import { getStaffRole } from '#lib/server/admin.js';
import { sanctionKindLabel } from '#lib/moderation.js';
import { scopeBlockMessage, writeBlockMessageFromError } from '#lib/server/siteSettings.js';
import type { Actions, PageServerLoad } from './$types';

const profileRowSchema = z.object({
	display_name: z.string().nullable().optional(),
	avatar_url: z.string().nullable().optional(),
	bio: z.string().nullable().optional(),
	links: z.unknown().optional()
});
const encounterJoinSchema = z.object({
	title: z.string().nullable().optional(),
	kind: z.string().nullable().optional(),
	level: z.coerce.number().nullable().optional(),
	bosses: z
		.array(z.object({ name: z.string(), image: z.string().nullable().optional() }))
		.nullable()
		.optional()
});
const accountFightRowSchema = z.object({
	id: z.string(),
	turns: z.coerce.number(),
	duration_seconds: z.coerce.number(),
	game_version: z.string().nullable().optional(),
	created_at: z.string(),
	published: z.boolean().nullable().optional(),
	encounters: z
		.union([encounterJoinSchema, z.array(encounterJoinSchema)])
		.nullable()
		.optional()
});
const guideContributionRowSchema = z.object({
	id: z.string(),
	target_type: z.enum(['dungeon', 'class', 'achievement']),
	target_id: z.string(),
	kind: z.enum(['tip', 'resource']),
	title: z.string(),
	url: z.string().nullable().optional(),
	created_at: z.string()
});
const sanctionRowSchema = z.object({
	id: z.string(),
	kind: z.enum(['warning', 'suspension']),
	reason: z.string(),
	issued_at: z.string(),
	expires_at: z.string().nullable().optional(),
	lifted_at: z.string().nullable().optional(),
	lift_reason: z.string().nullable().optional()
});
const guideTargetMeta = {
	dungeon: { label: 'Donjon', path: '/donjons/' },
	class: { label: 'Classe', path: '/classes/' },
	achievement: { label: 'Succès', path: '/succes/' }
} as const;

export const load: PageServerLoad = async ({ locals, url }) => {
	const user = await locals.getUser();
	if (!user || !locals.supabase) redirect(303, '/connexion');
	const [pending, profile, publications, ban, favoriteRows, guideContributionRows, sanctionRows] = await Promise.all([
		locals.supabase.from('account_removals').select('requested_at').eq('user_id', user.id).maybeSingle(),
		locals.supabase.from('profiles').select('display_name,avatar_url,bio,links').eq('id', user.id).maybeSingle(),
		locals.supabase.from('fights').select('id,turns,duration_seconds,game_version,created_at,published,encounters(title,kind,level,bosses(name,image))').eq('author_id', user.id).order('created_at', { ascending: false }),
		locals.supabase.from('banned_users').select('reason,expires_at').eq('user_id', user.id).maybeSingle(),
		listUserFavoriteRows(locals.supabase, user.id),
		locals.supabase.from('guide_entries').select('id,target_type,target_id,kind,title,url,created_at').eq('author_id', user.id).order('created_at', { ascending: false }).order('id', { ascending: true }),
		locals.supabase.from('user_sanctions').select('id,kind,reason,issued_at,expires_at,lifted_at,lift_reason').eq('user_id', user.id).order('issued_at', { ascending: false }).limit(50)
	]);
	if (pending.error || profile.error) error(503, 'Le profil est temporairement indisponible.');
	if (publications.error) error(503, 'Tes publications sont temporairement indisponibles.');
	if (ban.error) error(503, 'Ton compte est temporairement indisponible.');
	if (guideContributionRows.error) error(503, 'Tes contributions aux guides sont temporairement indisponibles.');
	if (sanctionRows.error) error(503, 'Ton historique de modération est temporairement indisponible.');
	const parsedSanctions = z.array(sanctionRowSchema).safeParse(sanctionRows.data ?? []);
	if (!parsedSanctions.success) error(503, 'Ton historique de modération est temporairement indisponible.');
	const now = Date.now();
	const sanctionList = parsedSanctions.data.map((row) => {
		const expiresAt = row.expires_at ?? null;
		const liftedAt = row.lifted_at ?? null;
		const active = row.kind === 'suspension' && !liftedAt && expiresAt !== null && Date.parse(expiresAt) > now;
		return {
			id: row.id,
			kind: row.kind,
			kindLabel: sanctionKindLabel(row.kind),
			reason: row.reason,
			issuedAt: row.issued_at,
			expiresAt,
			liftedAt,
			liftReason: row.lift_reason ?? '',
			active
		};
	});
	const banRow = ban.data as { reason?: string | null; expires_at?: string | null } | null;
	const banActive = Boolean(banRow && (!banRow.expires_at || Date.parse(banRow.expires_at) > now));
	const parsedProfile = profileRowSchema.safeParse(profile.data ?? {});
	const parsedPublications = z.array(accountFightRowSchema).safeParse(publications.data ?? []);
	const parsedGuideContributions = z.array(guideContributionRowSchema).safeParse(guideContributionRows.data ?? []);
	if (!parsedProfile.success || !parsedPublications.success || !parsedGuideContributions.success) error(503, 'Tes publications sont temporairement indisponibles.');
	const guideContributions = parsedGuideContributions.data.map((row) => ({
		id: row.id,
		targetType: row.target_type,
		targetId: row.target_id,
		targetLabel: guideTargetMeta[row.target_type].label,
		targetHref: guideTargetMeta[row.target_type].path + encodeURIComponent(row.target_id),
		kind: row.kind,
		title: row.title,
		url: row.url ?? null,
		createdAt: row.created_at
	}));
	const profileData = parsedProfile.data;
	const fights = parsedPublications.data
		.map((row) => {
			const encounter = Array.isArray(row.encounters) ? row.encounters[0] : row.encounters;
			return {
				id: row.id,
				title: encounter?.title ?? 'Combat',
				kind: encounter?.kind ?? '',
				level: encounter?.level ?? 0,
				turns: row.turns,
				duration_seconds: row.duration_seconds,
				game_version: row.game_version ?? null,
				created_at: row.created_at,
				published: Boolean(row.published),
				bosses: (encounter?.bosses ?? []).map((boss) => ({ name: boss.name, image: boss.image ?? null }))
			};
		})
		.filter((fight) => (fightKinds as readonly string[]).includes(fight.kind) && isPublicFightKind(fight.kind));
	const notificationPages = Math.min(10, Math.max(1, Number.parseInt(url.searchParams.get('notifs') ?? '1', 10) || 1));
	const [favorites, followedAuthors, notifications, unreadNotifications, allBadges] = await Promise.all([
		listFavoriteFights(
			locals.supabase,
			favoriteRows.map((row) => row.fight_id)
		),
		listFollowedAuthors(locals.supabase, user.id),
		listUserNotifications(locals.supabase, user.id, 50 * notificationPages),
		countUnreadNotifications(locals.supabase, user.id),
		getAllDungeonBadges(locals.supabase)
	]);
	const publicationsWithBadges = attachFightBadges(fights, allBadges);
	const favoriteFights = attachFightBadges(favorites, allBadges);
	return {
		deletionPending: Boolean(pending.data),
		userId: user.id,
		hasProfile: Boolean(profile.data),
		displayName: profileData.display_name ?? suggestedDisplayName(user),
		avatarUrl: profileData.avatar_url ?? avatarUrlFromUser(user),
		providerLabel: oauthProviderLabel(user),
		bio: profileData.bio ?? '',
		links: parseProfileLinks(profileData.links),
		staffRole: await getStaffRole(locals),
		admin: (await getStaffRole(locals)) === 'admin',
		banned: banActive ? String(banRow?.reason ?? '') : null,
		banExpiresAt: banActive ? (banRow?.expires_at ?? null) : null,
		sanctions: sanctionList,
		publications: publicationsWithBadges,
		favorites: favoriteFights,
		favoriteCount: favoriteFights.length,
		followedAuthors,
		notifications: notifications.items,
		notificationsHasMore: notifications.hasMore,
		nextNotificationsPage: notificationPages + 1,
		unreadNotifications,
		guideContributions
	};
};

const fightIdSchema = z
	.string()
	.regex(/^[a-z0-9-]+$/)
	.max(100);

function profileSaveError(failure: { code?: string | null; message?: string | null } | null | undefined) {
	const blocked = writeBlockMessageFromError(failure?.message);
	if (blocked) return fail(503, { message: blocked, error: true });
	if (failure?.code === '23505') {
		return fail(409, { message: 'Ce pseudo est déjà pris. Choisis-en un autre.', error: true });
	}
	return fail(503, { message: 'Impossible d’enregistrer le profil. Réessaie plus tard.', error: true });
}

export const actions: Actions = {
	profile: async ({ locals, request }) => {
		const user = await locals.getUser();
		if (!user || !locals.supabase) redirect(303, '/connexion');
		const result = readProfileForm(await request.formData());
		if (!result.success) {
			return fail(400, {
				message: `Vérifie le pseudo (2 à 40 caractères), la bio (${MAX_PROFILE_BIO} caractères max.) et jusqu’à ${MAX_PROFILE_LINKS} liens uniques avec un libellé et une URL http(s) valide.`,
				error: true
			});
		}
		const profileFields = {
			display_name: result.data.displayName,
			bio: result.data.bio,
			links: result.data.links
		};
		const updated = await locals.supabase.from('profiles').update(profileFields).eq('id', user.id).select('id');
		if (updated.error) return profileSaveError(updated.error);
		if (!updated.data?.length) {
			const signupBlock = scopeBlockMessage(locals.siteSettings, 'signups');
			if (signupBlock) return fail(503, { message: signupBlock, error: true });
			const inserted = await locals.supabase.from('profiles').insert({ id: user.id, ...profileFields });
			if (inserted.error) return profileSaveError(inserted.error);
		}
		return { message: 'Profil enregistré.' };
	},
	unfollowAuthor: async ({ locals, request }) => {
		const user = await locals.getUser();
		if (!user || !locals.supabase) redirect(303, '/connexion');
		const parsed = z.object({ authorId: z.uuid() }).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Auteur invalide.' });
		const { error } = await locals.supabase.from('author_follows').delete().eq('follower_id', user.id).eq('author_id', parsed.data.authorId);
		if (error) return fail(503, { message: 'Impossible de ne plus suivre cet auteur. Réessaie plus tard.' });
		return { message: 'Auteur retiré de tes suivis.' };
	},
	markNotificationRead: async ({ locals, request }) => {
		const user = await locals.getUser();
		if (!user || !locals.supabase) redirect(303, '/connexion');
		const parsed = z.object({ id: z.uuid() }).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Notification invalide.' });
		const { error } = await locals.supabase.from('user_notifications').update({ read_at: new Date().toISOString() }).eq('user_id', user.id).eq('id', parsed.data.id);
		if (error) return fail(503, { message: 'Impossible de marquer cette notification. Réessaie plus tard.' });
		return { message: 'Notification marquée comme lue.' };
	},
	markAllNotificationsRead: async ({ locals }) => {
		const user = await locals.getUser();
		if (!user || !locals.supabase) redirect(303, '/connexion');
		const { error } = await locals.supabase.from('user_notifications').update({ read_at: new Date().toISOString() }).eq('user_id', user.id).is('read_at', null);
		if (error) return fail(503, { message: 'Impossible de marquer les notifications. Réessaie plus tard.' });
		return { message: 'Toutes les notifications sont marquées comme lues.' };
	},
	removeFavorite: async ({ locals, request }) => {
		const user = await locals.getUser();
		if (!user || !locals.supabase) redirect(303, '/connexion');
		const parsed = z.object({ id: fightIdSchema }).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Favori invalide.' });
		const { error } = await locals.supabase.from('fight_favorites').delete().eq('user_id', user.id).eq('fight_id', parsed.data.id);
		if (error) return fail(503, { message: 'Impossible de retirer ce favori. Réessaie plus tard.' });
		return { message: 'Combat retiré de tes favoris.' };
	},
	deletePublication: async ({ locals, request }) => {
		const user = await locals.getUser();
		if (!user || !locals.supabase) redirect(303, '/connexion');
		const parsed = z.object({ id: fightIdSchema }).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Publication invalide.' });
		const { data: owned, error: lookupFailure } = await locals.supabase.from('fights').select('id').eq('id', parsed.data.id).eq('author_id', user.id).maybeSingle();
		if (lookupFailure) return fail(503, { message: 'Impossible de vérifier la publication.' });
		const paths = owned ? await listFightScreenshotPaths(locals.supabase, [parsed.data.id]) : [];
		const { data: deleted, error } = await locals.supabase.from('fights').delete().eq('id', parsed.data.id).eq('author_id', user.id).select('id');
		if (error) return fail(503, { message: writeBlockMessageFromError(error.message) ?? 'Impossible de supprimer la publication. Réessaie plus tard.' });
		if (!deleted?.length) return fail(404, { message: 'Publication introuvable.' });
		resetAllDungeonBadgesCache();
		if (!(await removeStoragePaths(locals.supabase, paths))) return fail(503, { message: 'Publication retirée. Nettoyage en attente.' });
		return { message: 'Publication supprimée.' };
	},
	deleteGuideContribution: async ({ locals, request }) => {
		const user = await locals.getUser();
		if (!user || !locals.supabase) redirect(303, '/connexion');
		const parsed = z.object({ id: z.uuid() }).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Contribution invalide.' });
		const { data: deleted, error: failure } = await locals.supabase.from('guide_entries').delete().eq('id', parsed.data.id).eq('author_id', user.id).select('id');
		if (failure) return fail(503, { message: 'Impossible de supprimer cette contribution. Réessaie plus tard.' });
		if (!deleted?.length) return fail(404, { message: 'Contribution introuvable.' });
		return { message: 'Contribution supprimée.' };
	},
	deleteAccount: async ({ locals, request }) => {
		const user = await locals.getUser();
		if (!user || !locals.supabase) redirect(303, '/connexion');
		const values = Object.fromEntries(await request.formData());
		const parsed = z.object({ confirmation: z.literal('SUPPRIMER') }).safeParse(values);
		if (!parsed.success) {
			return fail(400, { message: 'Écris SUPPRIMER pour confirmer la suppression du compte.' });
		}
		if (!z.literal(user.id).safeParse(values.owner).success) return fail(409, { message: 'Session modifiée. Recharge la page et vérifie le compte à supprimer.', error: true });
		const inventory = await locals.supabase.rpc('begin_account_deletion');
		const paths = z.array(z.string()).safeParse(inventory.data);
		const pending = () => fail(503, { message: 'Suppression non terminée. Confirme à nouveau pour reprendre le nettoyage.', error: true });
		if (inventory.error || !paths.success) return pending();
		resetAllDungeonBadgesCache();
		if (!(await removeStoragePaths(locals.supabase, paths.data))) return pending();
		const { error } = await locals.supabase.rpc('delete_own_account');
		if (error) return pending();
		await locals.supabase.auth.signOut({ scope: 'global' });
		redirect(303, '/');
	},
	logout: async ({ locals }) => {
		if (locals.supabase) {
			const { error } = await locals.supabase.auth.signOut({ scope: 'local' });
			if (error) return fail(503, { message: 'Impossible de te déconnecter. Réessaie plus tard.' });
		}
		redirect(303, '/');
	}
};
