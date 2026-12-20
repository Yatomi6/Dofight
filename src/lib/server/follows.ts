import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { PUBLIC_FIGHT_KINDS } from '../catalogue.js';
import { parseNotificationChanges, type NotificationChange } from '../follows.js';

type Supabase = NonNullable<App.Locals['supabase']>;

const notificationRowSchema = z.object({
	id: z.string(),
	type: z.enum(['new_fight', 'fight_updated']),
	fight_id: z.string().nullable(),
	author_id: z.string().nullable(),
	changes: z.unknown(),
	created_at: z.string(),
	read_at: z.string().nullable()
});

export async function getFollowState(supabase: App.Locals['supabase'], authorId: string, userId: string | null): Promise<{ count: number; following: boolean }> {
	if (!supabase) return { count: 0, following: false };
	const [countResult, ownResult] = await Promise.all([supabase.rpc('get_author_follower_count', { p_author_id: authorId }), userId ? supabase.from('author_follows').select('author_id').eq('follower_id', userId).eq('author_id', authorId).maybeSingle() : Promise.resolve({ data: null, error: null })]);
	if (countResult.error || ownResult.error) error(503, 'Le suivi de cet auteur est temporairement indisponible.');
	const count = z.coerce.number().int().nonnegative().catch(0).parse(countResult.data);
	return { count, following: Boolean(userId && ownResult.data) };
}

export async function listFollowedAuthors(supabase: Supabase, userId: string): Promise<{ id: string; name: string; avatarUrl: string | null; createdAt: string }[]> {
	const rows: { author_id: string; created_at: string }[] = [];
	const pageSize = 500;
	for (let offset = 0; ; offset += pageSize) {
		const { data, error: failure } = await supabase
			.from('author_follows')
			.select('author_id,created_at')
			.eq('follower_id', userId)
			.order('created_at', { ascending: false })
			.order('author_id', { ascending: true })
			.range(offset, offset + pageSize - 1);
		if (failure) error(503, 'Tes auteurs suivis sont temporairement indisponibles.');
		const page = z.array(z.object({ author_id: z.string(), created_at: z.string() })).parse(data ?? []);
		rows.push(...page);
		if (page.length < pageSize) break;
	}
	const authorIds = [...new Set(rows.map((row) => row.author_id))];
	const names = new Map<string, string>();
	const avatars = new Map<string, string | null>();
	if (authorIds.length) {
		const { data: profiles } = await supabase.from('profiles').select('id,display_name,avatar_url').in('id', authorIds);
		for (const profile of profiles ?? []) {
			if (profile.id && profile.display_name) names.set(String(profile.id), String(profile.display_name));
			if (profile.id) avatars.set(String(profile.id), profile.avatar_url ? String(profile.avatar_url) : null);
		}
	}
	return rows.map((row) => ({
		id: row.author_id,
		name: names.get(row.author_id) ?? 'Auteur Dofight',
		avatarUrl: avatars.get(row.author_id) ?? null,
		createdAt: row.created_at
	}));
}

export type UserNotification = {
	id: string;
	type: 'new_fight' | 'fight_updated';
	fightId: string | null;
	fightTitle: string;
	fightAvailable: boolean;
	authorId: string | null;
	authorName: string;
	authorAvatarUrl: string | null;
	changes: NotificationChange[];
	createdAt: string;
	readAt: string | null;
};

export async function listUserNotifications(supabase: Supabase, userId: string, limit = 50): Promise<{ items: UserNotification[]; hasMore: boolean }> {
	const { data, error: failure } = await supabase
		.from('user_notifications')
		.select('id,type,fight_id,author_id,changes,created_at,read_at')
		.eq('user_id', userId)
		.order('created_at', { ascending: false })
		.limit(limit + 1);
	if (failure) error(503, 'Tes notifications sont temporairement indisponibles.');
	const allRows = z.array(notificationRowSchema).parse(data ?? []);
	const hasMore = allRows.length > limit;
	const rows = allRows.slice(0, limit);
	const fightIds = [...new Set(rows.map((row) => row.fight_id).filter((id): id is string => Boolean(id)))];
	const authorIds = [...new Set(rows.map((row) => row.author_id).filter((id): id is string => Boolean(id)))];
	const [fightsResult, profilesResult] = await Promise.all([fightIds.length ? supabase.from('fight_catalogue').select('id,title').in('id', fightIds).in('kind', PUBLIC_FIGHT_KINDS) : Promise.resolve({ data: [], error: null }), authorIds.length ? supabase.from('profiles').select('id,display_name,avatar_url').in('id', authorIds) : Promise.resolve({ data: [], error: null })]);
	const titles = new Map<string, string>();
	for (const fight of fightsResult.data ?? []) {
		if (fight.id && fight.title) titles.set(String(fight.id), String(fight.title));
	}
	const names = new Map<string, string>();
	const avatars = new Map<string, string | null>();
	for (const profile of profilesResult.data ?? []) {
		if (profile.id && profile.display_name) names.set(String(profile.id), String(profile.display_name));
		if (profile.id) avatars.set(String(profile.id), profile.avatar_url ? String(profile.avatar_url) : null);
	}
	return {
		hasMore,
		items: rows.map((row) => {
			const fightTitle = row.fight_id ? titles.get(row.fight_id) : undefined;
			return {
				id: row.id,
				type: row.type,
				fightId: row.fight_id,
				fightTitle: fightTitle ?? 'Combat non disponible',
				fightAvailable: Boolean(row.fight_id && fightTitle),
				authorId: row.author_id,
				authorName: (row.author_id ? names.get(row.author_id) : undefined) ?? 'Auteur Dofight',
				authorAvatarUrl: (row.author_id ? avatars.get(row.author_id) : undefined) ?? null,
				changes: parseNotificationChanges(row.changes),
				createdAt: row.created_at,
				readAt: row.read_at
			};
		})
	};
}

export async function countUnreadNotifications(supabase: Supabase, userId: string): Promise<number> {
	const { count, error: failure } = await supabase.from('user_notifications').select('id', { count: 'exact', head: true }).eq('user_id', userId).is('read_at', null);
	if (failure) {
		console.warn('Notifications non lues indisponibles :', failure.message);
		return 0;
	}
	return count ?? 0;
}
