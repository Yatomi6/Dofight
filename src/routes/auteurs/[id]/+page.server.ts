import { error, fail } from '@sveltejs/kit';
import { groupBadgesByDungeon } from '#lib/badges.js';
import { formatMonthYear } from '#lib/catalogue.js';
import { parseProfileLinks } from '#lib/profile.js';
import { attachFightBadges, getAllDungeonBadges } from '#lib/server/badges.js';
import { listAuthorFights, listDungeonOptions } from '#lib/server/catalogue.js';
import { firstBossImagesByDungeon } from '#lib/server/gameArt.js';
import { getFollowState } from '#lib/server/follows.js';
import { submitReport } from '#lib/server/moderation.js';
import type { Actions, PageServerLoad } from './$types';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const load: PageServerLoad = async ({ locals, params }) => {
	if (!uuid.test(params.id)) error(404, 'Auteur introuvable');
	const profileResult = locals.supabase ? locals.supabase.from('profiles').select('display_name,created_at,bio,links,avatar_url').eq('id', params.id).maybeSingle() : Promise.resolve({ data: null, error: null });
	const [profile, fights, user, allBadges, dungeons] = await Promise.all([profileResult, listAuthorFights(locals.supabase, params.id), locals.getUser(), getAllDungeonBadges(locals.supabase), listDungeonOptions(locals.supabase)]);
	if (profile.error) error(503, 'Le profil est temporairement indisponible.');
	if (!profile.data && !fights.length) error(404, 'Auteur introuvable');
	const followState = await getFollowState(locals.supabase, params.id, user?.id ?? null);

	const name = profile.data?.display_name ?? fights[0]?.author_name ?? 'Auteur Dofight';
	const avatarUrl = profile.data?.avatar_url ?? fights[0]?.author_avatar_url ?? null;
	const dungeonIds = new Set(fights.map((fight) => fight.encounter_id));
	const achievementNames = new Set(fights.flatMap((fight) => fight.achievements));
	const classes = new Map<string, { name: string; count: number; image: string | null }>();
	for (const fight of fights) {
		const seen = new Set<string>();
		for (const participant of fight.participants) {
			if (seen.has(participant.name)) continue;
			seen.add(participant.name);
			const entry = classes.get(participant.name);
			if (entry) entry.count += 1;
			else classes.set(participant.name, { name: participant.name, count: 1, image: participant.image ?? null });
		}
	}
	const favoriteClasses = [...classes.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'fr')).slice(0, 6);
	const totalDurationSeconds = fights.reduce((sum, fight) => sum + fight.duration_seconds, 0);
	const totalParticipants = fights.reduce((sum, fight) => sum + fight.participants.length, 0);

	const authorBadges = allBadges.filter((badge) => badge.author_id === params.id);

	return {
		author: {
			id: params.id,
			name,
			avatarUrl,
			memberSince: profile.data?.created_at ? formatMonthYear(profile.data.created_at) : null,
			bio: profile.data?.bio?.trim() ?? '',
			links: parseProfileLinks(profile.data?.links)
		},
		following: followState.following,
		followerCount: followState.count,
		loggedIn: Boolean(user),
		isOwnProfile: user?.id === params.id,
		summary: {
			publications: fights.length,
			dungeons: dungeonIds.size,
			classes: classes.size,
			achievements: achievementNames.size,
			totalDurationSeconds,
			totalParticipants,
			favoriteClasses
		},
		dungeonBadgeCount: authorBadges.length,
		dungeonBadgeGroups: groupBadgesByDungeon(authorBadges),
		dungeonImages: firstBossImagesByDungeon(dungeons.filter((dungeon) => authorBadges.some((badge) => badge.encounter_id === dungeon.id))),
		fights: attachFightBadges(fights, allBadges)
	};
};

export const actions: Actions = {
	report: async ({ locals, params, request }) => {
		if (!uuid.test(params.id)) return fail(404, { message: 'Auteur introuvable.' });
		const form = await request.formData();
		const result = await submitReport(locals, {
			targetType: 'profile',
			targetId: params.id,
			reasons: [...new Set(form.getAll('reasons').map((value) => String(value)))],
			message: String(form.get('message') ?? ''),
			expectedProfileId: params.id
		});
		if (!result.ok) return fail(result.status, { message: result.message });
		return { message: result.message };
	},
	follow: async ({ locals, params }) => {
		const user = await locals.getUser();
		if (!user || !locals.supabase) return fail(401, { message: 'Connecte-toi pour suivre cet auteur.' });
		if (!uuid.test(params.id)) return fail(404, { message: 'Auteur introuvable.' });
		if (user.id === params.id) return fail(400, { message: 'Tu ne peux pas suivre ton propre profil.' });
		const { error: failure } = await locals.supabase.from('author_follows').insert({ follower_id: user.id, author_id: params.id });
		if (failure) {
			if (failure.code === '23505') return { message: 'Tu suis déjà cet auteur.' };
			if (failure.code === '23503') return fail(404, { message: 'Auteur introuvable.' });
			return fail(503, { message: 'Impossible de suivre cet auteur. Réessaie plus tard.' });
		}
		return { message: 'Tu suis maintenant cet auteur.' };
	},
	unfollow: async ({ locals, params }) => {
		const user = await locals.getUser();
		if (!user || !locals.supabase) return fail(401, { message: 'Connecte-toi pour gérer tes auteurs suivis.' });
		if (!uuid.test(params.id)) return fail(404, { message: 'Auteur introuvable.' });
		const { error: failure } = await locals.supabase.from('author_follows').delete().eq('follower_id', user.id).eq('author_id', params.id);
		if (failure) return fail(503, { message: 'Impossible de ne plus suivre cet auteur. Réessaie plus tard.' });
		return { message: 'Tu ne suis plus cet auteur.' };
	}
};
