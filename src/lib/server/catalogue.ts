import { error } from '@sveltejs/kit';
import { z } from 'zod';
import {
	PUBLIC_FIGHT_KINDS, bossDetailSchema, classOptionSchema, encounterSchema, filterSchema, fightSchema,
	fightSortMeta, fightSuggestionSchema, normalize, parseFightSorts, publicStatisticsSchema, publicStatsSchema, sortFights, filterFights, videoIdentity,
	type ClassOption, type DungeonDetails, type DungeonOption, type Encounter, type Fight,
	type FightSort, type PublicStatistics, type PublicStats
} from '../catalogue.js';
import { demoFights } from '../fights.js';

export const LIBRARY_PAGE_SIZE = 20;

export type LibraryFilters = {
	q: string;
	members: string[];
	donjon: string;
	achievement: string;
	tri: FightSort[];
};

export type LibraryPage = { fights: Fight[]; total: number; page: number };
export type FightSuggestions = { suggestions: z.infer<typeof fightSuggestionSchema>[]; total: number };

function pickParam<T>(schema: { safeParse: (value: unknown) => { success: true; data: T } | { success: false } }, value: string | null, fallback: T): T {
	const parsed = schema.safeParse(value ?? undefined);
	return parsed.success ? parsed.data : fallback;
}

export function parseLibraryFilters(searchParams: URLSearchParams): LibraryFilters {
	const shape = filterSchema.shape;
	const members = [...new Set(searchParams.getAll('member')
		.map((value) => value.trim())
		.filter((value) => value.length > 0 && value.length <= 80))]
		.sort((a, b) => a.localeCompare(b, 'fr'))
		.slice(0, 25);
	return {
		q: pickParam(shape.q, searchParams.get('q'), ''),
		members,
		donjon: pickParam(shape.donjon, searchParams.get('donjon'), ''),
		achievement: pickParam(shape.achievement, searchParams.get('achievement'), ''),
		tri: parseFightSorts(searchParams.getAll('tri'))
	};
}

export function parsePageParam(searchParams: URLSearchParams): number {
	const raw = Number(searchParams.get('page') ?? '1');
	return Number.isInteger(raw) && raw >= 1 ? Math.min(raw, 10000) : 1;
}
const fightColumns = 'id,title,kind,level,team,participants,turns,duration_seconds,video_url,description,bosses,boss_details,achievements,achievement_details,encounter_id,is_demo,author_id,author_name,created_at';
const libraryFightColumns = fightColumns + ',group_size,min_level,max_level';

function demoPublicFights() {
	return demoFights.filter((fight) => fight.kind && PUBLIC_FIGHT_KINDS.includes(fight.kind as (typeof PUBLIC_FIGHT_KINDS)[number]));
}

function filterLibraryQuery(query: any, filters: LibraryFilters) {
	let filtered = query;
	const search = normalize(filters.q.trim()).replace(/[%_\\]/g, ' ').replace(/\s+/g, ' ').trim();
	if (search) filtered = filtered.ilike('search_text', `%${search}%`);
	if (filters.members.length) filtered = filtered.contains('team', filters.members);
	if (filters.donjon) filtered = filtered.eq('encounter_id', filters.donjon);
	if (filters.achievement) filtered = filtered.contains('achievements', [filters.achievement]);
	return filtered;
}

function applyLibraryOrder(query: any, sorts: readonly FightSort[]) {
	const criteria: readonly FightSort[] = sorts.length ? sorts : ['recent'];
	let ordered = query;
	let hasDate = false;
	for (const sort of criteria) {
		const { column, ascending, key } = fightSortMeta(sort);
		ordered = ordered.order(column, { ascending });
		if (key === 'date') hasDate = true;
	}
	if (!hasDate) ordered = ordered.order('created_at', { ascending: false });
	return ordered.order('id', { ascending: true });
}

export async function listFightsPage(supabase: App.Locals['supabase'], filters: LibraryFilters, page: number, pageSize = LIBRARY_PAGE_SIZE): Promise<LibraryPage> {
	if (!supabase) {
		const filtered = sortFights(filterFights(demoPublicFights(), filters), filters.tri);
		const total = filtered.length;
		const totalPages = Math.max(1, Math.ceil(total / pageSize));
		const actualPage = Math.min(Math.max(1, page), totalPages);
		const start = (actualPage - 1) * pageSize;
		return { fights: filtered.slice(start, start + pageSize), total, page: actualPage };
	}
	const buildQuery = (targetPage: number) => applyLibraryOrder(
		filterLibraryQuery(
			supabase.from('fight_catalogue').select(libraryFightColumns, { count: 'exact' }).in('kind', PUBLIC_FIGHT_KINDS),
			filters
		),
		filters.tri
	)
		.range((targetPage - 1) * pageSize, targetPage * pageSize - 1);
	let actualPage = Math.max(1, page);
	let result = await buildQuery(actualPage);
	// PostgREST renvoie PGRST103 quand le décalage dépasse le nombre total de lignes.
	if (result.error?.code === 'PGRST103' && actualPage > 1) {
		const first = await buildQuery(1);
		if (first.error) error(503, 'Le catalogue est temporairement indisponible.');
		actualPage = Math.max(1, Math.ceil((first.count ?? 0) / pageSize));
		result = actualPage === 1 ? first : await buildQuery(actualPage);
	}
	if (result.error) error(503, 'Le catalogue est temporairement indisponible.');
	return { fights: z.array(fightSchema).parse(result.data ?? []), total: result.count ?? 0, page: actualPage };
}

export async function listFightSuggestions(supabase: App.Locals['supabase'], filters: LibraryFilters): Promise<FightSuggestions> {
	if (!supabase) {
		const filtered = sortFights(filterFights(demoPublicFights(), filters), filters.tri);
		const seen = new Set<string>();
		const suggestions = filtered.filter((fight) => {
			if (seen.has(fight.encounter_id)) return false;
			seen.add(fight.encounter_id);
			return true;
		}).slice(0, 20).map((fight) => ({
			id: fight.id, title: fight.title, level: fight.level, encounter_id: fight.encounter_id,
			boss_details: fight.boss_details, is_demo: fight.is_demo
		}));
		return { suggestions, total: filtered.length };
	}
	const { data, count, error: failure } = await applyLibraryOrder(
		filterLibraryQuery(
			supabase.from('fight_catalogue').select('id,title,level,encounter_id,boss_details,is_demo,group_size,min_level,max_level', { count: 'exact' }).in('kind', PUBLIC_FIGHT_KINDS),
			filters
		),
		filters.tri
	)
		.range(0, 79);
	if (failure) error(503, 'Le catalogue est temporairement indisponible.');
	const rows = z.array(fightSuggestionSchema).parse(data ?? []);
	const seen = new Set<string>();
	const suggestions = rows.filter((fight) => {
		if (seen.has(fight.encounter_id)) return false;
		seen.add(fight.encounter_id);
		return true;
	}).slice(0, 20);
	return { suggestions, total: count ?? 0 };
}

export async function listLatestFights(supabase: App.Locals['supabase'], limit = 3): Promise<Fight[]> {
	if (!supabase) return sortFights(demoPublicFights(), ['recent']).slice(0, limit);
	const { data, error: failure } = await supabase.from('fight_catalogue')
		.select(fightColumns).in('kind', PUBLIC_FIGHT_KINDS)
		.order('created_at', { ascending: false }).order('id', { ascending: true }).limit(limit);
	if (failure) error(503, 'Le catalogue est temporairement indisponible.');
	return z.array(fightSchema).parse(data ?? []);
}

export async function listAuthorFights(supabase: App.Locals['supabase'], authorId: string): Promise<Fight[]> {
	if (!supabase) return demoPublicFights().filter((fight) => fight.author_id === authorId);
	const { data, error: failure } = await supabase.from('fight_catalogue')
		.select(fightColumns).eq('author_id', authorId).in('kind', PUBLIC_FIGHT_KINDS)
		.order('created_at', { ascending: false }).order('id', { ascending: true }).limit(200);
	if (failure) error(503, 'Les publications sont temporairement indisponibles.');
	return z.array(fightSchema).parse(data ?? []);
}

export async function getFight(supabase: App.Locals['supabase'], id: string) {
	if (!supabase) return demoPublicFights().find((fight) => fight.id === id);
	const { data, error: failure } = await supabase.from('fight_catalogue')
		.select(fightColumns).eq('id', id).in('kind', PUBLIC_FIGHT_KINDS).maybeSingle();
	if (failure) error(503, 'Le combat est temporairement indisponible.');
	if (!data) return undefined;
	return fightSchema.parse(data);
}

export async function listClasses(supabase: App.Locals['supabase']): Promise<ClassOption[]> {
	if (!supabase) {
		return [...new Set(demoFights.flatMap((fight) => fight.team))].sort()
			.map((name) => ({ id: name, name, image: null }));
	}
	const { data, error: failure } = await supabase.from('classes').select('id,name,image').order('name');
	if (failure) error(503, 'Les classes sont temporairement indisponibles.');
	return z.array(classOptionSchema).parse(data ?? []);
}

export async function searchDungeons(supabase: App.Locals['supabase'], query: string, limit = 20, offset = 0): Promise<{ dungeons: DungeonOption[]; total: number }> {
	if (!supabase) {
		const needle = normalize(query.trim());
		const seen = new Map<string, DungeonOption>();
		for (const fight of demoFights) {
			if (seen.has(fight.encounter_id)) continue;
			if (needle && !normalize([fight.title, ...fight.bosses].join(' ')).includes(needle)) continue;
			seen.set(fight.encounter_id, { id: fight.encounter_id, title: fight.title, level: fight.level, is_demo: fight.is_demo, bosses: fight.boss_details });
		}
		const all = [...seen.values()].sort((a, b) => a.title.localeCompare(b.title, 'fr'));
		return { dungeons: all.slice(offset, offset + limit), total: all.length };
	}
	const { data, error: failure } = await supabase.rpc('search_dungeons', { p_query: query, p_limit: limit, p_offset: offset });
	if (failure) error(503, 'La recherche de donjons est temporairement indisponible.');
	const rows = z.array(z.object({
		id: z.string(), title: z.string(), level: z.coerce.number().int(), is_demo: z.boolean(),
		bosses: z.array(bossDetailSchema), total_count: z.coerce.number().int()
	})).parse(data ?? []);
	let total = rows[0]?.total_count;
	if (total === undefined) {
		const { data: countData, error: countFailure } = await supabase.rpc('count_dungeons', { p_query: query });
		if (countFailure) error(503, 'La recherche de donjons est temporairement indisponible.');
		total = Number(countData ?? 0);
	}
	return {
		dungeons: rows.map(({ total_count: _total, ...dungeon }) => dungeon),
		total
	};
}

export async function getDungeonDetails(supabase: App.Locals['supabase'], id: string, includeDemo = false): Promise<DungeonDetails | undefined> {
	if (!supabase) {
		const fight = demoFights.find((entry) => entry.encounter_id === id);
		if (!fight) return undefined;
		const achievements = fight.achievement_details?.map((achievement, index) => ({
			id: achievement.id ?? `${fight.encounter_id}-${index + 1}`,
			encounter_id: fight.encounter_id,
			name: achievement.name,
			image: achievement.image
		})) ?? fight.achievements.map((name, index) => ({
			id: `${fight.encounter_id}-${index + 1}`,
			encounter_id: fight.encounter_id,
			name,
			image: null
		}));
		return {
			encounter: { id: fight.encounter_id, title: fight.title, kind: fight.kind, level: fight.level, is_demo: fight.is_demo },
			bosses: fight.boss_details,
			achievements
		};
	}
	const { data: raw, error: failure } = await supabase.from('encounters')
		.select('id,title,kind,level,is_demo,bosses(name,image)').eq('id', id).in('kind', PUBLIC_FIGHT_KINDS).maybeSingle();
	if (failure) error(503, 'Le donjon est temporairement indisponible.');
	if (!raw || (!includeDemo && raw.is_demo)) return undefined;
	const encounter = encounterSchema.parse({ id: raw.id, title: raw.title, kind: raw.kind, level: raw.level, is_demo: raw.is_demo });
	const bosses = z.array(bossDetailSchema).parse(raw.bosses ?? []);
	const { data: achievementRows, error: achievementFailure } = await supabase.from('achievements')
		.select('id,encounter_id,name,image').eq('encounter_id', id).order('name');
	if (achievementFailure) error(503, 'Les succès du donjon sont temporairement indisponibles.');
	const achievements = (achievementRows ?? []).map((row) => ({
		id: row.id as string, encounter_id: row.encounter_id as string, name: row.name as string,
		image: (row.image as string | null) ?? null
	}));
	return { encounter, bosses, achievements };
}

export async function getPublicStats(supabase: App.Locals['supabase']): Promise<PublicStats> {
	if (!supabase) {
		const visible = demoPublicFights();
		// Même règle que la RPC SQL : les démos sont comptées à part et exclues des classes.
		return { total_fights: visible.length, demo_fights: visible.length, real_fights: 0, classes: [] };
	}
	const { data, error: failure } = await supabase.rpc('get_public_stats');
	if (failure) error(503, 'Les statistiques sont temporairement indisponibles.');
	return publicStatsSchema.parse(data);
}

export async function getPublicStatistics(supabase: App.Locals['supabase']): Promise<PublicStatistics> {
	if (!supabase) {
		const base = await getPublicStats(supabase);
		return {
			...base,
			avg_duration_seconds: 0,
			top_dungeons: [],
			durations_by_dungeon: [],
			durations_by_class: [],
			durations_by_achievement: [],
			durations_by_group_size: [],
			durations_by_level: []
		};
	}
	const { data, error: failure } = await supabase.rpc('get_public_statistics');
	if (failure) error(503, 'Les statistiques sont temporairement indisponibles.');
	return publicStatisticsSchema.parse(data);
}

export async function listSitemapData(supabase: App.Locals['supabase']) {
	if (!supabase) {
		const fights = demoPublicFights();
		const authors = new Map<string, string>();
		for (const fight of fights) {
			if (fight.author_id) {
				const previous = authors.get(fight.author_id);
				if (!previous || fight.created_at > previous) authors.set(fight.author_id, fight.created_at);
			}
		}
		return {
			fights: fights.map((fight) => ({ id: fight.id, lastmod: fight.created_at })),
			authors: [...authors].sort(([left], [right]) => left.localeCompare(right)).map(([id, lastmod]) => ({ id, lastmod }))
		};
	}
	const fights: { id: string; lastmod: string }[] = [];
	const authors = new Map<string, string>();
	const pageSize = 1000;
	const rowSchema = z.object({ id: z.string(), author_id: z.string().nullable().optional(), created_at: z.string() });
	for (let offset = 0; ; offset += pageSize) {
		const { data, error: failure } = await supabase.from('fight_catalogue')
			.select('id,author_id,created_at').in('kind', PUBLIC_FIGHT_KINDS)
			.order('id', { ascending: true }).range(offset, offset + pageSize - 1);
		if (failure) error(503, 'Le plan du site est temporairement indisponible.');
		const rows = z.array(rowSchema).parse(data ?? []);
		for (const row of rows) {
			fights.push({ id: row.id, lastmod: row.created_at });
			if (row.author_id) {
				const previous = authors.get(row.author_id);
				if (!previous || row.created_at > previous) authors.set(row.author_id, row.created_at);
			}
		}
		if (rows.length < pageSize) break;
	}
	return {
		fights,
		authors: [...authors].sort(([left], [right]) => left.localeCompare(right)).map(([id, lastmod]) => ({ id, lastmod }))
	};
}

export async function findFightByVideoUrl(supabase: App.Locals['supabase'], videoUrl: string, excludeId = ''): Promise<{ id: string; title: string } | null> {
	const value = videoUrl.trim();
	if (!value) return null;
	if (!supabase) {
		const identity = videoIdentity(value);
		if (!identity) return null;
		const fight = demoPublicFights().find((entry) => entry.id !== excludeId && videoIdentity(entry.video_url) === identity);
		return fight ? { id: fight.id, title: fight.title } : null;
	}
	const { data, error: failure } = await supabase.rpc('find_duplicate_video', { p_url: value, p_exclude: excludeId || null });
	if (failure) error(503, 'La vérification de la vidéo est temporairement indisponible.');
	const rows = z.array(z.object({ id: z.string(), title: z.string() })).parse(data ?? []);
	return rows[0] ?? null;
}

// Pagination stable pour les listes d'administration (le sélecteur peut dépasser la limite PostgREST).
async function listEncounters(supabase: NonNullable<App.Locals['supabase']>): Promise<Encounter[]> {
	const encounters: Encounter[] = [];
	const pageSize = 500;
	for (let offset = 0; ; offset += pageSize) {
		const { data, error: failure } = await supabase.from('encounters')
			.select('id,title,kind,level,is_demo').in('kind', PUBLIC_FIGHT_KINDS).order('title').order('id')
			.range(offset, offset + pageSize - 1);
		if (failure) error(503, 'Le catalogue des combats est temporairement indisponible.');
		const rows = z.array(encounterSchema).parse(data);
		encounters.push(...rows);
		if (rows.length < pageSize) return encounters;
	}
}

// Références complètes réservées à l'administration (catalogue, images, listes d'édition).
export async function listReferences(supabase: App.Locals['supabase']) {
	if (!supabase) {
		const seen = new Set<string>();
		const encounters: Encounter[] = [];
		for (const fight of demoFights) {
			if (seen.has(fight.encounter_id)) continue;
			seen.add(fight.encounter_id);
			encounters.push({ id: fight.encounter_id, title: fight.title, kind: fight.kind, level: fight.level, is_demo: fight.is_demo });
		}
		return {
			classes: [...new Set(demoFights.flatMap((f) => f.team))].sort().map((name) => ({ id: name, name, image: null as string | null })),
			encounters, bosses: [], achievements: []
		};
	}
	const [classes, encounters, bosses, achievements] = await Promise.all([
		supabase.from('classes').select('id,name,image').order('name'),
		listEncounters(supabase),
		supabase.from('bosses').select('id,encounter_id,name,image').order('name'),
		supabase.from('achievements').select('id,encounter_id,name,image').order('name')
	]);
	if ([classes, bosses, achievements].some((result) => result.error)) {
		error(503, 'Les références du catalogue sont temporairement indisponibles.');
	}
	const encounterIds = new Set(encounters.map((entry) => entry.id));
	return {
		classes: classes.data ?? [], encounters,
		bosses: (bosses.data ?? []).filter((boss) => encounterIds.has(boss.encounter_id)),
		achievements: (achievements.data ?? []).filter((achievement) => encounterIds.has(achievement.encounter_id))
	};
}
