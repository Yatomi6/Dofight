import { error } from '@sveltejs/kit';
import { formatMonthYear } from '#lib/catalogue.js';
import { listAuthorFights } from '#lib/server/catalogue.js';
import type { PageServerLoad } from './$types';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const load: PageServerLoad = async ({ locals, params }) => {
	if (!uuid.test(params.id)) error(404, 'Auteur introuvable');
	const profileResult = locals.supabase
		? locals.supabase.from('profiles').select('display_name,created_at').eq('id', params.id).maybeSingle()
		: Promise.resolve({ data: null, error: null });
	const [profile, fights] = await Promise.all([
		profileResult,
		listAuthorFights(locals.supabase, params.id)
	]);
	if (profile.error) error(503, 'Le profil est temporairement indisponible.');
	if (!profile.data && !fights.length) error(404, 'Auteur introuvable');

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

	return {
		author: {
			id: params.id,
			name,
			memberSince: profile.data?.created_at ? formatMonthYear(profile.data.created_at) : null
		},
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
		fights
	};
};
