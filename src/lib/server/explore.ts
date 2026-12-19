import { error } from '@sveltejs/kit';
import { z } from 'zod';
import {
	PUBLIC_FIGHT_KINDS, classOptionSchema, fightSchema,
	type ClassOption, type DungeonDetails
} from '../catalogue.js';
import {
	leaderboardRowSchema, publicAchievementSchema, timelinePointSchema,
	type BestFightCriterion, type LeaderboardPeriod, type LeaderboardRow, type PublicAchievement, type TimelinePoint
} from '../explore.js';
import { fightColumns, getDungeonDetails } from './catalogue.js';

export const BEST_FIGHTS_PAGE_SIZE = 20;
export const ACHIEVEMENTS_PAGE_SIZE = 60;

const bestFightColumns = fightColumns + ',group_size,min_level,max_level';

export type BestFightTarget =
	| { type: 'dungeon'; encounterId: string }
	| { type: 'class'; className: string }
	| { type: 'achievement'; achievementName: string };

export type BestFightsPage = {
	fights: z.infer<typeof fightSchema>[];
	total: number;
	page: number;
	pageSize: number;
	totalPages: number;
};

function applyBestFightOrder(query: any, criterion: BestFightCriterion) {
	let ordered = query;
	if (criterion === 'duree') {
		ordered = ordered.order('duration_seconds', { ascending: true }).order('turns', { ascending: true })
			.order('created_at', { ascending: false });
	} else if (criterion === 'tours') {
		ordered = ordered.order('turns', { ascending: true }).order('duration_seconds', { ascending: true })
			.order('created_at', { ascending: false });
	} else if (criterion === 'niveau') {
		ordered = ordered.order('min_level', { ascending: true }).order('max_level', { ascending: true })
			.order('group_size', { ascending: true }).order('duration_seconds', { ascending: true });
	} else {
		ordered = ordered.order('created_at', { ascending: false });
	}
	return ordered.order('id', { ascending: true });
}

export async function listBestFights(
	supabase: App.Locals['supabase'],
	target: BestFightTarget,
	criterion: BestFightCriterion,
	page = 1,
	pageSize = BEST_FIGHTS_PAGE_SIZE
): Promise<BestFightsPage> {
	if (!supabase) return { fights: [], total: 0, page: 1, pageSize, totalPages: 1 };
	const safePage = Math.min(Math.max(1, Math.trunc(page) || 1), 10000);
	let query = supabase.from('fight_catalogue')
		.select(bestFightColumns, { count: 'exact' })
		.in('kind', PUBLIC_FIGHT_KINDS);
	if (target.type === 'dungeon') query = query.eq('encounter_id', target.encounterId);
	else if (target.type === 'class') query = query.contains('team', [target.className]);
	else query = query.contains('achievements', [target.achievementName]);
	const { data, count, error: failure } = await applyBestFightOrder(query, criterion)
		.range((safePage - 1) * pageSize, safePage * pageSize - 1);
	if (failure) error(503, 'Les meilleurs combats sont temporairement indisponibles.');
	const fights = z.array(fightSchema).parse(data ?? []);
	const total = count ?? 0;
	return {
		fights,
		total,
		page: safePage,
		pageSize,
		totalPages: Math.max(1, Math.ceil(total / pageSize))
	};
}

export async function getLeaderboard(supabase: App.Locals['supabase'], period: LeaderboardPeriod): Promise<LeaderboardRow[]> {
	if (!supabase) return [];
	const { data, error: failure } = await supabase.rpc('get_contributor_leaderboard', { p_period: period });
	if (failure) error(503, 'Le palmarès est temporairement indisponible.');
	return z.array(leaderboardRowSchema).parse(data ?? []);
}

export async function getPublicationTimeline(supabase: App.Locals['supabase'], months: number): Promise<TimelinePoint[]> {
	if (!supabase) return [];
	const { data, error: failure } = await supabase.rpc('get_publication_timeline', { p_months: months });
	if (failure) error(503, 'L’évolution des publications est temporairement indisponible.');
	return z.array(timelinePointSchema).parse(data ?? []);
}

export async function getClassDetails(supabase: App.Locals['supabase'], id: string): Promise<ClassOption | undefined> {
	if (!supabase) return undefined;
	const { data, error: failure } = await supabase.from('classes').select('id,name,image').eq('id', id).maybeSingle();
	if (failure) error(503, 'La classe est temporairement indisponible.');
	if (!data) return undefined;
	const parsed = classOptionSchema.safeParse(data);
	return parsed.success ? parsed.data : undefined;
}

export async function getAchievementDetails(
	supabase: App.Locals['supabase'],
	id: string
): Promise<{ achievement: { id: string; encounter_id: string; name: string; image: string | null }; dungeon: DungeonDetails } | undefined> {
	if (!supabase) return undefined;
	const { data, error: failure } = await supabase.from('achievements')
		.select('id,encounter_id,name,image').eq('id', id).maybeSingle();
	if (failure) error(503, 'Le succès est temporairement indisponible.');
	if (!data) return undefined;
	const achievement = {
		id: String(data.id),
		encounter_id: String(data.encounter_id),
		name: String(data.name),
		image: data.image ? String(data.image) : null
	};
	const dungeon = await getDungeonDetails(supabase, achievement.encounter_id);
	if (!dungeon) return undefined;
	return { achievement, dungeon };
}

export async function listPublicAchievements(
	supabase: App.Locals['supabase'],
	query: string,
	page = 1,
	pageSize = ACHIEVEMENTS_PAGE_SIZE
): Promise<{ achievements: PublicAchievement[]; total: number; page: number; pageSize: number; totalPages: number }> {
	if (!supabase) return { achievements: [], total: 0, page: 1, pageSize, totalPages: 1 };
	const safePage = Math.min(Math.max(1, Math.trunc(page) || 1), 10000);
	const cleanQuery = query.trim().replace(/[%_]/g, ' ').replace(/\s+/g, ' ').slice(0, 120);
	const { data, error: failure } = await supabase.rpc('list_public_achievements', {
		p_query: cleanQuery,
		p_limit: pageSize,
		p_offset: (safePage - 1) * pageSize
	});
	if (failure) error(503, 'Les succès sont temporairement indisponibles.');
	const rows = z.array(publicAchievementSchema).parse(data ?? []);
	let total = rows[0]?.total_count ?? 0;
	if (!rows.length && safePage > 1) {
		const { data: countData, error: countFailure } = await supabase.rpc('count_public_achievements', { p_query: cleanQuery });
		if (countFailure) error(503, 'Les succès sont temporairement indisponibles.');
		total = Number(countData ?? 0);
	}
	return {
		achievements: rows.map(({ total_count: _total, ...entry }) => entry),
		total,
		page: safePage,
		pageSize,
		totalPages: Math.max(1, Math.ceil(total / pageSize))
	};
}

export async function listSitemapGuides(supabase: App.Locals['supabase']) {
	if (!supabase) return { dungeons: [] as string[], classes: [] as string[], achievements: [] as string[] };
	const [dungeonResult, classResult] = await Promise.all([
		supabase.from('encounters').select('id').in('kind', PUBLIC_FIGHT_KINDS).order('id'),
		supabase.from('classes').select('id').order('id')
	]);
	if (dungeonResult.error || classResult.error) error(503, 'Le plan du site est temporairement indisponible.');
	const achievements: string[] = [];
	const pageSize = 1000;
	for (let offset = 0; ; offset += pageSize) {
		const { data, error: failure } = await supabase.from('achievements').select('id')
			.order('id').range(offset, offset + pageSize - 1);
		if (failure) error(503, 'Le plan du site est temporairement indisponible.');
		const rows = z.array(z.object({ id: z.string() })).parse(data ?? []);
		achievements.push(...rows.map((row) => row.id));
		if (rows.length < pageSize) break;
	}
	return {
		dungeons: (dungeonResult.data ?? []).map((row) => String(row.id)),
		classes: (classResult.data ?? []).map((row) => String(row.id)),
		achievements
	};
}
