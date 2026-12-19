import { error, fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { isPublicFightKind } from '#lib/catalogue.js';
import { parseProfileLinks, readProfileForm } from '#lib/profile.js';
import { listFavoriteFights } from '#lib/server/catalogue.js';
import { listFightScreenshotPaths, listUserFavoriteRows, removeStoragePaths } from '#lib/server/community.js';
import { countUnreadNotifications, listFollowedAuthors, listUserNotifications } from '#lib/server/follows.js';
import { isAdmin } from '#lib/server/admin.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const user = await locals.getUser();
	if (!user || !locals.supabase) redirect(303, '/connexion');
	const [profile, publications, ban, favoriteRows] = await Promise.all([
		locals.supabase.from('profiles').select('display_name,bio,links').eq('id', user.id).maybeSingle(),
		locals.supabase.from('fights')
			.select('id,turns,duration_seconds,created_at,published,encounters(title,kind,level,bosses(name,image))')
			.eq('author_id', user.id).order('created_at', { ascending: false }),
		locals.supabase.from('banned_users').select('reason').eq('user_id', user.id).maybeSingle(),
		listUserFavoriteRows(locals.supabase, user.id)
	]);
	if (profile.error) error(503, 'Le profil est temporairement indisponible.');
	if (publications.error) error(503, 'Tes publications sont temporairement indisponibles.');
	const fights = (publications.data ?? []).map((row) => {
		const encounter = Array.isArray(row.encounters) ? row.encounters[0] : row.encounters;
		const bosses = encounter?.bosses;
		return {
			id: row.id as string,
			title: (encounter?.title as string | undefined) ?? 'Combat',
			kind: (encounter?.kind as string | undefined) ?? '',
			level: (encounter?.level as number | undefined) ?? 0,
			turns: row.turns as number,
			duration_seconds: row.duration_seconds as number,
			created_at: row.created_at as string,
			published: Boolean(row.published),
			bosses: (Array.isArray(bosses) ? bosses : []).map((boss) => ({
				name: boss.name as string,
				image: (boss.image as string | null) ?? null
			}))
		};
	}).filter((fight) => isPublicFightKind(fight.kind));
	const notificationPages = Math.min(10, Math.max(1, Number.parseInt(url.searchParams.get('notifs') ?? '1', 10) || 1));
	const [favorites, followedAuthors, notifications, unreadNotifications] = await Promise.all([
		listFavoriteFights(locals.supabase, favoriteRows.map((row) => row.fight_id)),
		listFollowedAuthors(locals.supabase, user.id),
		listUserNotifications(locals.supabase, user.id, 50 * notificationPages),
		countUnreadNotifications(locals.supabase, user.id)
	]);
	return {
		userId: user.id,
		email: user.email ?? '',
		displayName: profile.data?.display_name ?? '',
		bio: profile.data?.bio ?? '',
		links: parseProfileLinks(profile.data?.links),
		admin: await isAdmin(locals),
		banned: ban.data ? String(ban.data.reason ?? '') : null,
		publications: fights,
		favorites,
		favoriteCount: favorites.length,
		followedAuthors,
		notifications: notifications.items,
		notificationsHasMore: notifications.hasMore,
		nextNotificationsPage: notificationPages + 1,
		unreadNotifications
	};
};

const emailSchema = z.email().max(254);
const passwordSchema = z.string().min(8).max(128);
const fightIdSchema = z.string().regex(/^[a-z0-9-]+$/).max(100);

async function verifyCurrentPassword(supabase: NonNullable<App.Locals['supabase']>, email: string | undefined, password: string) {
	if (!email || !passwordSchema.safeParse(password).success) return false;
	const current = await supabase.auth.getUser();
	if (!current.data.user) return false;
	if (current.data.user.email !== email) return false;
	const { error: failure } = await supabase.auth.signInWithPassword({ email, password });
	return !failure;
}

export const actions: Actions = {
	profile: async ({ locals, request }) => {
		const user = await locals.getUser();
		if (!user || !locals.supabase) redirect(303, '/connexion');
		const result = readProfileForm(await request.formData());
		if (!result.success) {
			return fail(400, { message: 'Vérifie le pseudo (2 à 40 caractères), la bio (1000 caractères max.) et jusqu’à 5 liens uniques avec un libellé et une URL http(s) valide.' });
		}
		const { error } = await locals.supabase.from('profiles').upsert({
			id: user.id,
			display_name: result.data.displayName,
			bio: result.data.bio,
			links: result.data.links
		});
		if (error) {
			if (error.code === '23505') return fail(409, { message: 'Ce pseudo est déjà utilisé. Choisis-en un autre.' });
			return fail(503, { message: 'Impossible d’enregistrer le profil. Réessaie plus tard.' });
		}
		return { message: 'Profil enregistré.' };
	},
	unfollowAuthor: async ({ locals, request }) => {
		const user = await locals.getUser();
		if (!user || !locals.supabase) redirect(303, '/connexion');
		const parsed = z.object({ authorId: z.uuid() }).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Auteur invalide.' });
		const { error } = await locals.supabase.from('author_follows').delete()
			.eq('follower_id', user.id).eq('author_id', parsed.data.authorId);
		if (error) return fail(503, { message: 'Impossible de ne plus suivre cet auteur. Réessaie plus tard.' });
		return { message: 'Auteur retiré de tes suivis.' };
	},
	markNotificationRead: async ({ locals, request }) => {
		const user = await locals.getUser();
		if (!user || !locals.supabase) redirect(303, '/connexion');
		const parsed = z.object({ id: z.uuid() }).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Notification invalide.' });
		const { error } = await locals.supabase.from('user_notifications')
			.update({ read_at: new Date().toISOString() })
			.eq('user_id', user.id).eq('id', parsed.data.id);
		if (error) return fail(503, { message: 'Impossible de marquer cette notification. Réessaie plus tard.' });
		return { message: 'Notification marquée comme lue.' };
	},
	markAllNotificationsRead: async ({ locals }) => {
		const user = await locals.getUser();
		if (!user || !locals.supabase) redirect(303, '/connexion');
		const { error } = await locals.supabase.from('user_notifications')
			.update({ read_at: new Date().toISOString() })
			.eq('user_id', user.id).is('read_at', null);
		if (error) return fail(503, { message: 'Impossible de marquer les notifications. Réessaie plus tard.' });
		return { message: 'Toutes les notifications sont marquées comme lues.' };
	},
	changeEmail: async ({ locals, request, url }) => {
		const user = await locals.getUser();
		if (!user || !locals.supabase) redirect(303, '/connexion');
		const parsed = z.object({ newEmail: emailSchema, password: passwordSchema }).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Indique une adresse e-mail valide et ton mot de passe actuel.' });
		if (user.email && parsed.data.newEmail.toLowerCase() === user.email.toLowerCase()) {
			return fail(400, { message: 'Cette adresse est déjà celle de ton compte.' });
		}
		if (!(await verifyCurrentPassword(locals.supabase, user.email, parsed.data.password))) {
			return fail(400, { message: 'Mot de passe actuel incorrect.' });
		}
		const { error } = await locals.supabase.auth.updateUser(
			{ email: parsed.data.newEmail },
			{ emailRedirectTo: new URL('/auth/callback?next=/compte', url.origin).href }
		);
		if (error) return fail(503, { message: 'Impossible de changer l’adresse e-mail pour le moment. Réessaie plus tard.' });
		return { message: 'Demande envoyée : confirme le changement avec le lien reçu par e-mail (vérifie l’ancienne et la nouvelle adresse si les deux sont demandées).' };
	},
	changePassword: async ({ locals, request }) => {
		const user = await locals.getUser();
		if (!user || !locals.supabase) redirect(303, '/connexion');
		const parsed = z.object({
			currentPassword: passwordSchema,
			newPassword: passwordSchema,
			confirmPassword: z.string()
		}).refine((data) => data.newPassword === data.confirmPassword, { path: ['confirmPassword'] })
			.refine((data) => data.newPassword !== data.currentPassword, { path: ['newPassword'] })
			.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) {
			return fail(400, { message: 'Le nouveau mot de passe doit contenir 8 à 128 caractères, être identique à sa confirmation et différer de l’ancien.' });
		}
		if (!(await verifyCurrentPassword(locals.supabase, user.email, parsed.data.currentPassword))) {
			return fail(400, { message: 'Mot de passe actuel incorrect.' });
		}
		const { error } = await locals.supabase.auth.updateUser({ password: parsed.data.newPassword });
		if (error) return fail(503, { message: 'Impossible de changer le mot de passe pour le moment. Réessaie plus tard.' });
		return { message: 'Mot de passe modifié.' };
	},
	removeFavorite: async ({ locals, request }) => {
		const user = await locals.getUser();
		if (!user || !locals.supabase) redirect(303, '/connexion');
		const parsed = z.object({ id: fightIdSchema }).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Favori invalide.' });
		const { error } = await locals.supabase.from('fight_favorites').delete()
			.eq('user_id', user.id).eq('fight_id', parsed.data.id);
		if (error) return fail(503, { message: 'Impossible de retirer ce favori. Réessaie plus tard.' });
		return { message: 'Combat retiré de tes favoris.' };
	},
	deletePublication: async ({ locals, request }) => {
		const user = await locals.getUser();
		if (!user || !locals.supabase) redirect(303, '/connexion');
		const parsed = z.object({ id: fightIdSchema }).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Publication invalide.' });
		const { data: owned } = await locals.supabase.from('fights').select('id').eq('id', parsed.data.id).eq('author_id', user.id).maybeSingle();
		const paths = owned ? await listFightScreenshotPaths(locals.supabase, [parsed.data.id]) : [];
		const { error } = await locals.supabase.from('fights').delete().eq('id', parsed.data.id).eq('author_id', user.id);
		if (error) return fail(503, { message: 'Impossible de supprimer la publication. Réessaie plus tard.' });
		await removeStoragePaths(locals.supabase, paths);
		return { message: 'Publication supprimée.' };
	},
	deleteAccount: async ({ locals, request }) => {
		const user = await locals.getUser();
		if (!user || !locals.supabase) redirect(303, '/connexion');
		const parsed = z.object({
			password: passwordSchema,
			confirmation: z.literal('SUPPRIMER')
		}).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) {
			return fail(400, { message: 'Saisis ton mot de passe et écris SUPPRIMER pour confirmer la suppression du compte.' });
		}
		if (!(await verifyCurrentPassword(locals.supabase, user.email, parsed.data.password))) {
			return fail(400, { message: 'Mot de passe actuel incorrect.' });
		}
		const { data: ownedFights } = await locals.supabase.from('fights').select('id').eq('author_id', user.id);
		const paths = await listFightScreenshotPaths(locals.supabase, (ownedFights ?? []).map((row) => String(row.id)));
		const { error } = await locals.supabase.rpc('delete_own_account');
		if (error) return fail(503, { message: 'Impossible de supprimer le compte pour le moment. Réessaie plus tard.' });
		await removeStoragePaths(locals.supabase, paths);
		await locals.supabase.auth.signOut({ scope: 'local' });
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
