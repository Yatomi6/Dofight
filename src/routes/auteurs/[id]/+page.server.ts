import { error, fail } from '@sveltejs/kit';
import { groupBadgesByDungeon } from '#lib/badges.js';
import { formatMonthYear } from '#lib/catalogue.js';
import { parseProfileLinks } from '#lib/profile.js';
import { attachFightBadges, getAllDungeonBadges } from '#lib/server/badges.js';
import { listAuthorFights } from '#lib/server/catalogue.js';
import { getFollowState } from '#lib/server/follows.js';
import type { Actions, PageServerLoad } from './$types';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const load: PageServerLoad = async ({ locals, params }) => {
	if (!uuid.test(params.id)) error(404, 'Auteur introuvable');
	const profileResult = locals.supabase
		? locals.supabase.from('profiles').select('display_name,created_at,bio,links').eq('id', params.id).maybeSingle()
		: Promise.resolve({ data: null, error: null });
	const [profile, fights, user, allBadges] = await Promise.all([
		profileResult,
		listAuthorFights(locals.supabase, params.id),
		locals.getUser(),
		getAllDungeonBadges(locals.supabase)
	]);
	if (profile.error) error(503, 'Le profil est temporairement indisponible.');
	if (!profile.data && !fights.length) error(404, 'Auteur introuvable');
	const followState = await getFollowState(locals.supabase, params.id, user?.id ?? null);

	const name = profile.data?.display_name ?? fights[0]?.author_name ?? 'Auteur Dofight';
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
	const favoriteClasses = [...classes.values()]
		.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'fr'))
		.slice(0, 6);
	const totalDurationSeconds = fights.reduce((sum, fight) => sum + fight.duration_seconds, 0);
	const avgDurationSeconds = fights.length ? Math.round(totalDurationSeconds / fights.length) : 0;
	const totalParticipants = fights.reduce((sum, fight) => sum + fight.participants.length, 0);

	const badgeDefinitions = [
		{ id: 'first', label: 'Première publication', description: 'Publier 1 combat', progress: fights.length, target: 1 },
		{ id: 'contributor', label: 'Contributeur', description: 'Publier 5 combats', progress: fights.length, target: 5 },
		{ id: 'veteran', label: 'Vétéran', description: 'Publier 10 combats', progress: fights.length, target: 10 },
		{ id: 'explorer', label: 'Explorateur', description: 'Couvrir 3 donjons différents', progress: dungeonIds.size, target: 3 },
		{ id: 'versatile', label: 'Polyvalent', description: 'Jouer 5 classes différentes', progress: classes.size, target: 5 },
		{ id: 'strategist', label: 'Stratège', description: 'Partager 5 succès différents', progress: achievementNames.size, target: 5 }
	];
	const badges = badgeDefinitions.map((badge) => {
		const progress = Math.min(badge.progress, badge.target);
		return { ...badge, progress, achieved: badge.progress >= badge.target };
	});

	const authorBadges = allBadges.filter((badge) => badge.author_id === params.id);

	return {
		author: {
			id: params.id,
			name,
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
			avgDurationSeconds,
			totalDurationSeconds,
			totalParticipants,
			favoriteClasses,
			badges
		},
		dungeonBadgeCount: authorBadges.length,
		dungeonBadgeGroups: groupBadgesByDungeon(authorBadges),
		fights: attachFightBadges(fights, allBadges)
	};
};

export const actions: Actions = {
	follow: async ({ locals, params }) => {
		const user = await locals.getUser();
		if (!user || !locals.supabase) return fail(401, { message: 'Connecte-toi pour suivre cet auteur.' });
		if (!uuid.test(params.id)) return fail(404, { message: 'Auteur introuvable.' });
		if (user.id === params.id) return fail(400, { message: 'Tu ne peux pas suivre ton propre profil.' });
		const { error: failure } = await locals.supabase.from('author_follows')
			.insert({ follower_id: user.id, author_id: params.id });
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
		const { error: failure } = await locals.supabase.from('author_follows').delete()
			.eq('follower_id', user.id).eq('author_id', params.id);
		if (failure) return fail(503, { message: 'Impossible de ne plus suivre cet auteur. Réessaie plus tard.' });
		return { message: 'Tu ne suis plus cet auteur.' };
	}
};
