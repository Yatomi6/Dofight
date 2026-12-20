import { error } from '@sveltejs/kit';
import { z } from 'zod';
import {
	PUBLIC_FIGHT_KINDS,
	achievementOptionSchema,
	bossDetailSchema,
	classOptionSchema,
	encounterSchema,
	filterSchema,
	fightSchema,
	fightSortMeta,
	fightSuggestionSchema,
	gameVersionSchema,
	normalize,
	parseFightSorts,
	publicStatisticsSchema,
	publicStatsSchema,
	type ClassOption,
	type CompositionMode,
	type DungeonDetails,
	type DungeonOption,
	type Encounter,
	type Fight,
	type FightSort,
	type PublicStatistics,
	type PublicStats
} from '../catalogue.js';
import { attachFightBadges, getAllDungeonBadges } from './badges.js';

export const LIBRARY_PAGE_SIZE = 20;

export type LibraryFilters = {
	q: string;
	members: string[];
	donjon: string;
	achievements: string[];
	author: string;
	version: string;
	composition: CompositionMode;
	turnsMin: number | null;
	turnsMax: number | null;
	durationMin: number | null;
	durationMax: number | null;
	levelMin: number | null;
	levelMax: number | null;
	tri: FightSort[];
};

export type LibraryPage = { fights: Fight[]; total: number; page: number };
export type FightSuggestions = { suggestions: z.infer<typeof fightSuggestionSchema>[]; total: number };

function pickParam<T>(schema: { safeParse: (value: unknown) => { success: true; data: T } | { success: false } }, value: string | null, fallback: T): T {
	const parsed = schema.safeParse(value ?? undefined);
	return parsed.success ? parsed.data : fallback;
}

function parseBound(searchParams: URLSearchParams, param: string, min: number, max: number): number | null {
	const raw = searchParams.get(param);
	if (raw === null) return null;
	const trimmed = raw.trim();
	if (!/^\d+$/.test(trimmed)) return null;
	const value = Number(trimmed);
	return Number.isInteger(value) && value >= min && value <= max ? value : null;
}

export function parseLibraryFilters(searchParams: URLSearchParams): LibraryFilters {
	const shape = filterSchema.shape;
	const members = [
		...new Set(
			searchParams
				.getAll('member')
				.map((value) => value.trim())
				.filter((value) => value.length > 0 && value.length <= 80)
		)
	]
		.sort((a, b) => a.localeCompare(b, 'fr'))
		.slice(0, 25);
	const achievements = [
		...new Set(
			searchParams
				.getAll('achievement')
				.map((value) => value.trim())
				.filter((value) => value.length > 0 && value.length <= 160)
		)
	]
		.sort((a, b) => a.localeCompare(b, 'fr'))
		.slice(0, 25);
	const composition = pickParam(shape.composition, searchParams.get('composition'), 'partielle');
	return {
		q: pickParam(shape.q, searchParams.get('q'), ''),
		members,
		donjon: pickParam(shape.donjon, searchParams.get('donjon'), ''),
		achievements,
		author: pickParam(shape.author, searchParams.get('auteur'), ''),
		version: pickParam(shape.version, searchParams.get('version'), ''),
		composition: members.length ? composition : 'partielle',
		turnsMin: parseBound(searchParams, 'tours_min', 1, 1000),
		turnsMax: parseBound(searchParams, 'tours_max', 1, 1000),
		durationMin: parseBound(searchParams, 'duree_min', 0, 1440),
		durationMax: parseBound(searchParams, 'duree_max', 0, 1440),
		levelMin: parseBound(searchParams, 'niveau_min', 1, 200),
		levelMax: parseBound(searchParams, 'niveau_max', 1, 200),
		tri: parseFightSorts(searchParams.getAll('tri'))
	};
}

// Retire les succès qui n'appartiennent pas au donjon choisi et la composition exacte sans classes.
export function sanitizeLibraryFilters(filters: LibraryFilters, dungeonAchievements: readonly string[]): LibraryFilters {
	filters.achievements = filters.donjon ? filters.achievements.filter((name) => dungeonAchievements.includes(name)) : [];
	if (!filters.members.length) filters.composition = 'partielle';
	return filters;
}

export function parsePageParam(searchParams: URLSearchParams): number {
	const raw = Number(searchParams.get('page') ?? '1');
	return Number.isInteger(raw) && raw >= 1 ? Math.min(raw, 10000) : 1;
}

export function canonicalLibraryParams(filters: LibraryFilters, page = 1): URLSearchParams {
	const params = new URLSearchParams();
	if (filters.q) params.set('q', filters.q);
	for (const member of filters.members) params.append('member', member);
	if (filters.donjon) params.set('donjon', filters.donjon);
	for (const achievement of filters.achievements) params.append('achievement', achievement);
	if (filters.author) params.set('auteur', filters.author);
	if (filters.version) params.set('version', filters.version);
	if (filters.members.length && filters.composition === 'exacte') params.set('composition', 'exacte');
	if (filters.turnsMin !== null) params.set('tours_min', String(filters.turnsMin));
	if (filters.turnsMax !== null) params.set('tours_max', String(filters.turnsMax));
	if (filters.durationMin !== null) params.set('duree_min', String(filters.durationMin));
	if (filters.durationMax !== null) params.set('duree_max', String(filters.durationMax));
	if (filters.levelMin !== null) params.set('niveau_min', String(filters.levelMin));
	if (filters.levelMax !== null) params.set('niveau_max', String(filters.levelMax));
	const defaultSort = filters.tri.length === 1 && filters.tri[0] === 'recent';
	if (!defaultSort) for (const value of filters.tri) params.append('tri', value);
	if (page > 1) params.set('page', String(page));
	return params;
}
export const fightColumns = 'id,title,kind,level,team,participants,turns,duration_seconds,video_url,description,game_version,bosses,boss_details,achievements,achievement_details,encounter_id,author_id,author_name,author_avatar_url,created_at';
const libraryFightColumns = fightColumns + ',group_size,min_level,max_level';

type FilterableQuery = {
	ilike(column: string, pattern: string): FilterableQuery;
	eq(column: string, value: unknown): FilterableQuery;
	contains(column: string, value: unknown): FilterableQuery;
	gte(column: string, value: unknown): FilterableQuery;
	lte(column: string, value: unknown): FilterableQuery;
	order(column: string, options?: { ascending?: boolean }): FilterableQuery;
};

function filterLibraryQuery<T extends object>(query: T, filters: LibraryFilters): T {
	let filtered = query as unknown as FilterableQuery;
	const search = normalize(filters.q.trim())
		.replace(/[%_\\]/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
	if (search) filtered = filtered.ilike('search_text', `%${search}%`);
	const author = normalize(filters.author.trim())
		.replace(/[%_\\]/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
	if (author) filtered = filtered.ilike('author_search', `%${author}%`);
	if (filters.version) filtered = filtered.eq('game_version', filters.version);
	if (filters.members.length) {
		filtered = filtered.contains('team', filters.members);
		if (filters.composition === 'exacte') filtered = filtered.eq('group_size', filters.members.length);
	}
	if (filters.donjon) filtered = filtered.eq('encounter_id', filters.donjon);
	if (filters.achievements.length) filtered = filtered.contains('achievements', filters.achievements);
	if (filters.turnsMin !== null) filtered = filtered.gte('turns', filters.turnsMin);
	if (filters.turnsMax !== null) filtered = filtered.lte('turns', filters.turnsMax);
	if (filters.durationMin !== null) filtered = filtered.gte('duration_seconds', filters.durationMin * 60);
	if (filters.durationMax !== null) filtered = filtered.lte('duration_seconds', filters.durationMax * 60);
	if (filters.levelMin !== null) filtered = filtered.gte('level', filters.levelMin);
	if (filters.levelMax !== null) filtered = filtered.lte('level', filters.levelMax);
	return filtered as unknown as T;
}

function applyLibraryOrder<T extends object>(query: T, sorts: readonly FightSort[]): T {
	const criteria: readonly FightSort[] = sorts.length ? sorts : ['recent'];
	let ordered = query as unknown as FilterableQuery;
	let hasDate = false;
	for (const sort of criteria) {
		const { column, ascending, key } = fightSortMeta(sort);
		ordered = ordered.order(column, { ascending });
		if (key === 'date') hasDate = true;
	}
	if (!hasDate) ordered = ordered.order('created_at', { ascending: false });
	return ordered.order('id', { ascending: true }) as unknown as T;
}

export async function listFightsPage(supabase: App.Locals['supabase'], filters: LibraryFilters, page: number, pageSize = LIBRARY_PAGE_SIZE): Promise<LibraryPage> {
	if (!supabase) return { fights: [], total: 0, page: 1 };
	const buildQuery = (targetPage: number) => applyLibraryOrder(filterLibraryQuery(supabase.from('fight_catalogue').select(libraryFightColumns, { count: 'exact' }).in('kind', PUBLIC_FIGHT_KINDS), filters), filters.tri).range((targetPage - 1) * pageSize, targetPage * pageSize - 1);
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
	const badgeRecords = await getAllDungeonBadges(supabase);
	const fights = attachFightBadges(z.array(fightSchema).parse(result.data ?? []), badgeRecords);
	return { fights, total: result.count ?? 0, page: actualPage };
}

export async function listFightSuggestions(supabase: App.Locals['supabase'], filters: LibraryFilters): Promise<FightSuggestions> {
	if (!supabase) return { suggestions: [], total: 0 };
	const { data, count, error: failure } = await applyLibraryOrder(filterLibraryQuery(supabase.from('fight_catalogue').select('id,title,level,encounter_id,boss_details,group_size,min_level,max_level', { count: 'exact' }).in('kind', PUBLIC_FIGHT_KINDS), filters), filters.tri).range(0, 79);
	if (failure) error(503, 'Le catalogue est temporairement indisponible.');
	const rows = z.array(fightSuggestionSchema).parse(data ?? []);
	const seen = new Set<string>();
	const suggestions = rows
		.filter((fight) => {
			if (seen.has(fight.encounter_id)) return false;
			seen.add(fight.encounter_id);
			return true;
		})
		.slice(0, 20);
	return { suggestions, total: count ?? 0 };
}

export function achievementImagesByName(achievements: readonly { name: string; image: string | null }[]): Record<string, string> {
	const images: Record<string, string> = {};
	for (const achievement of achievements) {
		if (achievement.image) images[achievement.name] = achievement.image;
	}
	return images;
}

export async function listLatestFights(supabase: App.Locals['supabase'], limit = 3): Promise<Fight[]> {
	if (!supabase) return [];
	const { data, error: failure } = await supabase.from('fight_catalogue').select(fightColumns).in('kind', PUBLIC_FIGHT_KINDS).order('created_at', { ascending: false }).order('id', { ascending: true }).limit(limit);
	if (failure) error(503, 'Le catalogue est temporairement indisponible.');
	const badgeRecords = await getAllDungeonBadges(supabase);
	return attachFightBadges(z.array(fightSchema).parse(data ?? []), badgeRecords);
}

export async function listAuthorFights(supabase: App.Locals['supabase'], authorId: string): Promise<Fight[]> {
	if (!supabase) return [];
	const fights: Fight[] = [];
	const pageSize = 500;
	for (let offset = 0; ; offset += pageSize) {
		const { data, error: failure } = await supabase
			.from('fight_catalogue')
			.select(fightColumns)
			.eq('author_id', authorId)
			.in('kind', PUBLIC_FIGHT_KINDS)
			.order('created_at', { ascending: false })
			.order('id', { ascending: true })
			.range(offset, offset + pageSize - 1);
		if (failure) error(503, 'Les publications sont temporairement indisponibles.');
		const page = z.array(fightSchema).parse(data ?? []);
		fights.push(...page);
		if (page.length < pageSize) break;
	}
	return fights;
}

export async function listFavoriteFights(supabase: App.Locals['supabase'], favoriteIds: readonly string[]): Promise<Fight[]> {
	if (!supabase || !favoriteIds.length) return [];
	const byId = new Map<string, Fight>();
	const chunkSize = 100;
	for (let offset = 0; offset < favoriteIds.length; offset += chunkSize) {
		const chunk = favoriteIds.slice(offset, offset + chunkSize);
		const { data, error: failure } = await supabase.from('fight_catalogue').select(libraryFightColumns).in('id', chunk).in('kind', PUBLIC_FIGHT_KINDS);
		if (failure) error(503, 'Tes favoris sont temporairement indisponibles.');
		for (const fight of z.array(fightSchema).parse(data ?? [])) byId.set(fight.id, fight);
	}
	return favoriteIds.map((id) => byId.get(id)).filter((fight): fight is Fight => Boolean(fight));
}

export async function getFight(supabase: App.Locals['supabase'], id: string) {
	if (!supabase) return undefined;
	const { data, error: failure } = await supabase.from('fight_catalogue').select(fightColumns).eq('id', id).in('kind', PUBLIC_FIGHT_KINDS).maybeSingle();
	if (failure) error(503, 'Le combat est temporairement indisponible.');
	if (!data) return undefined;
	const fight = fightSchema.parse(data);
	const badgeRecords = await getAllDungeonBadges(supabase);
	return attachFightBadges([fight], badgeRecords)[0];
}

export async function listLibraryGameVersions(supabase: App.Locals['supabase']): Promise<string[]> {
	if (!supabase) return [];
	const { data, error: failure } = await supabase.rpc('get_library_game_versions');
	if (failure) error(503, 'Les versions du jeu sont temporairement indisponibles.');
	const parsed = z.array(gameVersionSchema).safeParse(data ?? []);
	if (!parsed.success) error(503, 'Les versions du jeu sont temporairement indisponibles.');
	return parsed.data;
}

export async function listClasses(supabase: App.Locals['supabase']): Promise<ClassOption[]> {
	if (!supabase) return [];
	const { data, error: failure } = await supabase.from('classes').select('id,name,image').order('name');
	if (failure) error(503, 'Les classes sont temporairement indisponibles.');
	return z.array(classOptionSchema).parse(data ?? []);
}

export async function listDungeonOptions(supabase: App.Locals['supabase']): Promise<DungeonOption[]> {
	if (!supabase) return [];
	const options: DungeonOption[] = [];
	const pageSize = 500;
	const rowSchema = z.object({
		id: z.string(),
		title: z.string(),
		level: z.coerce.number().int().min(1).max(200),
		bosses: z.array(bossDetailSchema).default([])
	});
	for (let offset = 0; ; offset += pageSize) {
		const { data, error: failure } = await supabase
			.from('encounters')
			.select('id,title,level,bosses(name,image)')
			.in('kind', PUBLIC_FIGHT_KINDS)
			.order('title')
			.order('id')
			.range(offset, offset + pageSize - 1);
		if (failure) {
			// Préchargement facultatif : le formulaire garde son repli via /api/dungeons.
			console.warn('Préchargement des donjons indisponible :', failure.message);
			return [];
		}
		const rows = z.array(rowSchema).parse(data ?? []);
		options.push(...rows);
		if (rows.length < pageSize) return options;
	}
}

export async function searchDungeons(supabase: App.Locals['supabase'], query: string, limit = 20, offset = 0): Promise<{ dungeons: DungeonOption[]; total: number }> {
	if (!supabase) return { dungeons: [], total: 0 };
	const { data, error: failure } = await supabase.rpc('search_dungeons', {
		p_query: query,
		p_limit: limit,
		p_offset: offset
	});
	if (failure) error(503, 'La recherche de donjons est temporairement indisponible.');
	const rows = z
		.array(
			z.object({
				id: z.string(),
				title: z.string(),
				level: z.coerce.number().int(),
				bosses: z.array(bossDetailSchema),
				total_count: z.coerce.number().int()
			})
		)
		.parse(data ?? []);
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

export const DUNGEONS_PAGE_SIZE = 24;

export async function listPublicDungeons(supabase: App.Locals['supabase'], query: string, page = 1, pageSize = DUNGEONS_PAGE_SIZE): Promise<{ dungeons: DungeonOption[]; total: number; page: number; pageSize: number; totalPages: number }> {
	if (!supabase) return { dungeons: [], total: 0, page: 1, pageSize, totalPages: 1 };
	const safePage = Math.min(Math.max(1, Math.trunc(page) || 1), 10000);
	const cleanQuery = query.trim().replace(/[%_]/g, ' ').replace(/\s+/g, ' ').slice(0, 120).trim();
	const offsetFor = (targetPage: number) => (targetPage - 1) * pageSize;
	let result = await searchDungeons(supabase, cleanQuery, pageSize, offsetFor(safePage));
	const total = result.total;
	const totalPages = Math.max(1, Math.ceil(total / pageSize));
	let actualPage = safePage;
	if (actualPage > totalPages) {
		actualPage = totalPages;
		result = await searchDungeons(supabase, cleanQuery, pageSize, offsetFor(actualPage));
	}
	return { dungeons: result.dungeons, total, page: actualPage, pageSize, totalPages };
}

export async function getDungeonDetails(supabase: App.Locals['supabase'], id: string): Promise<DungeonDetails | undefined> {
	if (!supabase) return undefined;
	const [encounterResult, achievementResult] = await Promise.all([supabase.from('encounters').select('id,title,kind,level,bosses(name,image)').eq('id', id).in('kind', PUBLIC_FIGHT_KINDS).maybeSingle(), supabase.from('achievements').select('id,encounter_id,name,image').eq('encounter_id', id).order('name')]);
	if (encounterResult.error) error(503, 'Le donjon est temporairement indisponible.');
	const raw = encounterResult.data;
	if (!raw) return undefined;
	if (achievementResult.error) error(503, 'Les succès du donjon sont temporairement indisponibles.');
	const encounter = encounterSchema.parse({ id: raw.id, title: raw.title, kind: raw.kind, level: raw.level });
	const bosses = z.array(bossDetailSchema).parse(raw.bosses ?? []);
	const achievements = z.array(achievementOptionSchema).parse(achievementResult.data ?? []);
	return { encounter, bosses, achievements };
}

export async function getPublicStats(supabase: App.Locals['supabase']): Promise<PublicStats> {
	if (!supabase) return { total_fights: 0, classes: [] };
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
	if (!supabase) return { fights: [], authors: [] };
	const fights: { id: string; lastmod: string }[] = [];
	const authors = new Map<string, string>();
	const pageSize = 1000;
	const rowSchema = z.object({ id: z.string(), author_id: z.string().nullable().optional(), created_at: z.string() });
	for (let offset = 0; ; offset += pageSize) {
		const { data, error: failure } = await supabase
			.from('fight_catalogue')
			.select('id,author_id,created_at')
			.in('kind', PUBLIC_FIGHT_KINDS)
			.order('id', { ascending: true })
			.range(offset, offset + pageSize - 1);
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
	if (!supabase) return null;
	const value = videoUrl.trim();
	if (!value) return null;
	const { data, error: failure } = await supabase.rpc('find_duplicate_video', {
		p_url: value,
		p_exclude: excludeId || null
	});
	if (failure) error(503, 'La vérification de la vidéo est temporairement indisponible.');
	const rows = z.array(z.object({ id: z.string(), title: z.string() })).parse(data ?? []);
	return rows[0] ?? null;
}

// Pagination stable pour les listes d'administration (le sélecteur peut dépasser la limite PostgREST).
async function listEncounters(supabase: NonNullable<App.Locals['supabase']>): Promise<Encounter[]> {
	const encounters: Encounter[] = [];
	const pageSize = 500;
	for (let offset = 0; ; offset += pageSize) {
		const { data, error: failure } = await supabase
			.from('encounters')
			.select('id,title,kind,level')
			.in('kind', PUBLIC_FIGHT_KINDS)
			.order('title')
			.order('id')
			.range(offset, offset + pageSize - 1);
		if (failure) error(503, 'Le catalogue des combats est temporairement indisponible.');
		const rows = z.array(encounterSchema).parse(data);
		encounters.push(...rows);
		if (rows.length < pageSize) return encounters;
	}
}

// Références complètes réservées à l'administration (catalogue, images, listes d'édition).
export async function listReferences(supabase: App.Locals['supabase']) {
	if (!supabase) return { classes: [] as ClassOption[], encounters: [] as Encounter[], bosses: [], achievements: [] };
	const [classes, encounters, bosses, achievements] = await Promise.all([supabase.from('classes').select('id,name,image').order('name'), listEncounters(supabase), supabase.from('bosses').select('id,encounter_id,name,image').order('name'), supabase.from('achievements').select('id,encounter_id,name,image').order('name')]);
	if ([classes, bosses, achievements].some((result) => result.error)) {
		error(503, 'Les références du catalogue sont temporairement indisponibles.');
	}
	const encounterIds = new Set(encounters.map((entry) => entry.id));
	return {
		classes: classes.data ?? [],
		encounters,
		bosses: (bosses.data ?? []).filter((boss) => encounterIds.has(boss.encounter_id)),
		achievements: (achievements.data ?? []).filter((achievement) => encounterIds.has(achievement.encounter_id))
	};
}
