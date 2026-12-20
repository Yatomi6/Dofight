import { z } from 'zod';
import { fightBadgeSchema } from './badges.js';
import { gameVersionSchema } from './gameVersion.js';

export { GAME_VERSION_MAX_LENGTH, GAME_VERSION_PATTERN, LATEST_GAME_VERSION, gameVersionSchema, initialGameVersion, normalizeGameVersionInput } from './gameVersion.js';

export const fightKinds = ['Donjon', 'Quête', 'Défi', 'Expédition'] as const;

// Types réellement proposés sur le site public. Les quêtes et les expéditions restent en base (stock) mais sont masquées côté public.
export const PUBLIC_FIGHT_KINDS = ['Donjon'] as const;
export const isPublicFightKind = (kind: string) => (PUBLIC_FIGHT_KINDS as readonly string[]).includes(kind);

export const encounterSchema = z.object({
	id: z
		.string()
		.regex(/^[a-z0-9-]+$/)
		.max(100),
	title: z.string().min(1).max(160),
	kind: z.enum(fightKinds),
	level: z.number().int().min(1).max(200)
});

export type Encounter = z.infer<typeof encounterSchema>;

export const bossSchema = z.object({
	id: z
		.string()
		.regex(/^[a-z0-9-]+$/)
		.max(120),
	encounter_id: z
		.string()
		.regex(/^[a-z0-9-]+$/)
		.max(100),
	name: z.string().min(1).max(160),
	image: z.string().max(500).nullable()
});

export type Boss = z.infer<typeof bossSchema>;

export const classOptionSchema = z.object({
	id: z.string(),
	name: z.string(),
	image: z.string().nullable()
});
export type ClassOption = z.infer<typeof classOptionSchema>;

export const PARTICIPANT_LEVEL_MIN = 1;
export const PARTICIPANT_LEVEL_MAX = 200;

export function isValidParticipantLevel(value: number): boolean {
	return Number.isInteger(value) && value >= PARTICIPANT_LEVEL_MIN && value <= PARTICIPANT_LEVEL_MAX;
}

export function clampParticipantLevel(value: number): number {
	if (!Number.isFinite(value)) return PARTICIPANT_LEVEL_MIN;
	return Math.min(PARTICIPANT_LEVEL_MAX, Math.max(PARTICIPANT_LEVEL_MIN, Math.trunc(value)));
}

export function normalizeParticipantLevelInput(value: string): string {
	const trimmed = value.trim();
	if (trimmed === '') return '';
	if (/^[0-9]+$/.test(trimmed)) {
		const digits = trimmed.replace(/^0+(?=\d)/, '');
		if (digits.length > 3) return String(PARTICIPANT_LEVEL_MAX);
		return String(clampParticipantLevel(Number(digits)));
	}
	const parsed = Number(trimmed);
	return Number.isFinite(parsed) ? String(clampParticipantLevel(parsed)) : '';
}

export const participantSchema = z.object({
	class_id: z.string().optional(),
	name: z.string(),
	level: z.number().int().min(PARTICIPANT_LEVEL_MIN).max(PARTICIPANT_LEVEL_MAX),
	stuff: z.string().nullable(),
	image: z.string().nullable().optional()
});

export const bossDetailSchema = z.object({
	name: z.string(),
	image: z.string().nullable()
});

export const achievementDetailSchema = z.object({
	id: z.string().optional(),
	name: z.string(),
	image: z.string().nullable()
});

export const dungeonOptionSchema = z.object({
	id: z.string(),
	title: z.string(),
	level: z.number().int().min(1).max(200),
	bosses: z.array(bossDetailSchema)
});
export type DungeonOption = z.infer<typeof dungeonOptionSchema>;

export const achievementOptionSchema = z.object({
	id: z.string(),
	encounter_id: z.string(),
	name: z.string(),
	image: z.string().nullable()
});
export type AchievementOption = z.infer<typeof achievementOptionSchema>;

export const dungeonDetailsSchema = z.object({
	encounter: encounterSchema,
	bosses: z.array(bossDetailSchema),
	achievements: z.array(achievementOptionSchema)
});
export type DungeonDetails = z.infer<typeof dungeonDetailsSchema>;

export const fightSuggestionSchema = z.object({
	id: z.string(),
	title: z.string(),
	level: z.number().int().min(1).max(200),
	encounter_id: z.string(),
	boss_details: z.array(bossDetailSchema)
});
export type FightSuggestion = z.infer<typeof fightSuggestionSchema>;

export const publicStatsSchema = z.object({
	total_fights: z.coerce.number().int().nonnegative(),
	classes: z.array(z.object({ name: z.string(), count: z.coerce.number().int().nonnegative() }))
});
export type PublicStats = z.infer<typeof publicStatsSchema>;

const statsDungeonSchema = z.object({
	id: z.string(),
	title: z.string(),
	level: z.coerce.number().int().min(1).max(200),
	count: z.coerce.number().int().nonnegative(),
	avg_duration_seconds: z.coerce.number().int().nonnegative(),
	bosses: z.array(bossDetailSchema).default([])
});
const statsDurationSchema = z.object({
	count: z.coerce.number().int().nonnegative(),
	avg_duration_seconds: z.coerce.number().int().nonnegative()
});
export const publicStatisticsSchema = publicStatsSchema.extend({
	avg_duration_seconds: z.coerce.number().int().nonnegative(),
	top_dungeons: z.array(statsDungeonSchema),
	durations_by_dungeon: z.array(statsDungeonSchema),
	durations_by_class: z.array(statsDurationSchema.extend({ name: z.string() })),
	durations_by_achievement: z.array(statsDurationSchema.extend({ id: z.string(), name: z.string(), image: z.string().nullable().default(null) })),
	durations_by_group_size: z.array(statsDurationSchema.extend({ size: z.coerce.number().int().min(1).max(8) })),
	durations_by_level: z.array(statsDurationSchema.extend({ range: z.string() }))
});
export type PublicStatistics = z.infer<typeof publicStatisticsSchema>;

export const fightSchema = encounterSchema.extend({
	team: z.array(z.string()),
	participants: z.array(participantSchema),
	turns: z.number().int().positive(),
	duration_seconds: z.number().int().min(1).max(86400),
	video_url: z.string(),
	description: z.string(),
	game_version: gameVersionSchema.nullable(),
	bosses: z.array(z.string()),
	boss_details: z.array(bossDetailSchema),
	achievements: z.array(z.string()),
	achievement_details: z.array(achievementDetailSchema).optional(),
	encounter_id: z.string(),
	author_id: z.string().nullable().optional(),
	author_name: z.string().nullable().optional(),
	author_avatar_url: z.string().nullable().optional(),
	badges: z.array(fightBadgeSchema).default([]),
	created_at: z.string()
});

export type Fight = z.infer<typeof fightSchema>;

export const compositionModes = ['partielle', 'exacte'] as const;
export type CompositionMode = (typeof compositionModes)[number];

export const filterSchema = z.object({
	q: z.string().trim().max(120).default(''),
	donjon: z
		.string()
		.trim()
		.regex(/^[a-z0-9-]*$/)
		.max(100)
		.default(''),
	author: z.string().trim().max(80).default(''),
	version: z.union([z.literal(''), gameVersionSchema]).default(''),
	composition: z.enum(compositionModes).default('partielle')
});

export const normalize = (value: string) =>
	value
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.toLocaleLowerCase('fr');

const shortDate = new Intl.DateTimeFormat('fr-FR', {
	day: 'numeric',
	month: 'short',
	year: 'numeric',
	timeZone: 'Europe/Paris'
});

export function formatDate(value: string) {
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? '' : shortDate.format(date);
}

const publicationDateTime = new Intl.DateTimeFormat('fr-FR', {
	day: '2-digit',
	month: '2-digit',
	year: 'numeric',
	hour: '2-digit',
	minute: '2-digit',
	second: '2-digit',
	hourCycle: 'h23',
	timeZone: 'Europe/Paris'
});

export function formatPublicationDate(value: string) {
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return '';
	const parts: Record<string, string> = {};
	for (const part of publicationDateTime.formatToParts(date)) parts[part.type] = part.value;
	return `${parts.day}/${parts.month}/${parts.year} ${parts.hour}:${parts.minute}:${parts.second}`;
}

const adminDateTime = new Intl.DateTimeFormat('fr-FR', {
	dateStyle: 'short',
	timeStyle: 'short',
	timeZone: 'Europe/Paris'
});

export function formatDateTime(value: string) {
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? value : adminDateTime.format(date);
}

const monthYear = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'Europe/Paris' });

export function formatMonthYear(value: string) {
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? '' : monthYear.format(date);
}

export function formatDuration(totalSeconds: number) {
	const hours = Math.floor(totalSeconds / 3600);
	const minutes = Math.floor((totalSeconds % 3600) / 60);
	const seconds = totalSeconds % 60;
	const parts: string[] = [];
	if (hours) parts.push(`${hours} h`);
	if (minutes || hours) parts.push(`${minutes} min`);
	if (seconds || (!hours && !minutes)) parts.push(`${seconds} s`);
	return parts.join(' ');
}

export function fightMarkImage(fight: Fight) {
	return isPublicFightKind(fight.kind) ? (fight.boss_details.find((boss) => boss.image)?.image ?? null) : null;
}

export function directVideoUrl(value: string) {
	try {
		const url = new URL(value);
		if (!/^https?:$/.test(url.protocol)) return null;
		return /\.(?:mp4|webm|ogv|ogg|mov)$/i.test(url.pathname) ? url.href : null;
	} catch {
		return null;
	}
}

export type VideoSource = { provider: 'youtube' | 'dailymotion'; id: string } | { provider: 'url'; url: string };

export function videoSource(value: string): VideoSource | null {
	try {
		const url = new URL(value.trim());
		if (!/^https?:$/.test(url.protocol)) return null;
		const host = url.hostname.toLowerCase().replace(/^(?:www|m)\./, '');
		if (host === 'youtu.be') {
			const id = url.pathname.split('/').filter(Boolean)[0];
			return id && /^[\w-]{6,}$/.test(id) ? { provider: 'youtube', id } : null;
		}
		if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
			if (url.pathname === '/watch' || url.pathname === '/watch/') {
				const id = url.searchParams.get('v');
				return id && /^[\w-]{6,}$/.test(id) ? { provider: 'youtube', id } : null;
			}
			const match = url.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]{6,})/);
			return match ? { provider: 'youtube', id: match[1] } : null;
		}
		if (host === 'dailymotion.com') {
			const match = url.pathname.match(/^\/video\/([a-zA-Z0-9]+)/);
			return match ? { provider: 'dailymotion', id: match[1] } : null;
		}
		if (host === 'dai.ly') {
			const id = url.pathname.split('/').filter(Boolean)[0];
			return id && /^[a-zA-Z0-9]+$/.test(id) ? { provider: 'dailymotion', id } : null;
		}
		return { provider: 'url', url: value.trim() };
	} catch {
		return null;
	}
}

export function videoIdentity(value: string) {
	const source = videoSource(value);
	if (!source) return null;
	return source.provider === 'url' ? 'url:' + source.url : source.provider + ':' + source.id;
}

export function videoEmbedUrl(value: string, startSeconds?: number) {
	const source = videoSource(value);
	const start = typeof startSeconds === 'number' && Number.isFinite(startSeconds) && startSeconds > 0 ? Math.floor(startSeconds) : null;
	if (source?.provider === 'youtube') {
		return `https://www.youtube-nocookie.com/embed/${source.id}` + (start !== null ? `?start=${start}&autoplay=1` : '');
	}
	if (source?.provider === 'dailymotion') {
		return `https://www.dailymotion.com/embed/video/${source.id}` + (start !== null ? `?start=${start}&autoplay=1` : '');
	}
	return null;
}

export const fightSortKeys = ['date', 'groupe', 'niveau-min', 'niveau-max', 'badges'] as const;
export type FightSortKey = (typeof fightSortKeys)[number];
export const fightSortOptions = [
	{ value: 'recent', label: 'Plus récents', key: 'date', column: 'created_at', ascending: false },
	{ value: 'ancien', label: 'Plus anciens', key: 'date', column: 'created_at', ascending: true },
	{ value: 'groupe-desc', label: 'Plus de personnages', key: 'groupe', column: 'group_size', ascending: false },
	{ value: 'groupe-asc', label: 'Moins de personnages', key: 'groupe', column: 'group_size', ascending: true },
	{
		value: 'niveau-min-desc',
		label: 'Niveau minimum des personnages : plus élevé d’abord',
		key: 'niveau-min',
		column: 'min_level',
		ascending: false
	},
	{
		value: 'niveau-min-asc',
		label: 'Niveau minimum des personnages : plus bas d’abord',
		key: 'niveau-min',
		column: 'min_level',
		ascending: true
	},
	{
		value: 'niveau-max-desc',
		label: 'Niveau maximum des personnages : plus élevé d’abord',
		key: 'niveau-max',
		column: 'max_level',
		ascending: false
	},
	{
		value: 'niveau-max-asc',
		label: 'Niveau maximum des personnages : plus bas d’abord',
		key: 'niveau-max',
		column: 'max_level',
		ascending: true
	},
	{ value: 'badges-desc', label: 'Plus de badges de donjon', key: 'badges', column: 'badge_count', ascending: false },
	{ value: 'badges-asc', label: 'Moins de badges de donjon', key: 'badges', column: 'badge_count', ascending: true }
] as const satisfies readonly { value: string; label: string; key: FightSortKey; column: string; ascending: boolean }[];
export type FightSort = (typeof fightSortOptions)[number]['value'];
export type FightSortOption = (typeof fightSortOptions)[number];
export const fightSorts: readonly FightSort[] = fightSortOptions.map((option) => option.value);
export const MAX_FIGHT_SORTS = fightSortKeys.length;

const fightSortByValue = Object.fromEntries(fightSortOptions.map((option) => [option.value, option])) as Record<FightSort, FightSortOption>;

export function isFightSort(value: string | null | undefined): value is FightSort {
	return typeof value === 'string' && (fightSorts as readonly string[]).includes(value);
}

export function fightSortMeta(value: FightSort): FightSortOption {
	return fightSortByValue[value];
}

export function fightSortKey(value: FightSort): FightSortKey {
	return fightSortByValue[value].key;
}

export function fightSortLabel(value: FightSort): string {
	return fightSortByValue[value].label;
}

// Paramètre `tri` répétable : un seul critère par champ, dans l'ordre de priorité donné.
export function parseFightSorts(values: readonly (string | null | undefined)[]): FightSort[] {
	const result: FightSort[] = [];
	const seen = new Set<FightSortKey>();
	for (const value of values) {
		if (!isFightSort(value)) continue;
		const key = fightSortKey(value);
		if (seen.has(key)) continue;
		seen.add(key);
		result.push(value);
		if (result.length >= MAX_FIGHT_SORTS) break;
	}
	return result.length ? result : ['recent'];
}

export function addFightSort(sorts: readonly FightSort[], value: FightSort): FightSort[] {
	const current: FightSort[] = sorts.length ? [...sorts] : ['recent'];
	if (current.some((entry) => fightSortKey(entry) === fightSortKey(value))) return current;
	// Tant que seul le tri par défaut est actif, le nouveau critère devient le tri principal.
	if (current.length === 1 && current[0] === 'recent') return [value];
	return [...current, value];
}

export function setFightSort(sorts: readonly FightSort[], index: number, value: FightSort): FightSort[] {
	const current: FightSort[] = sorts.length ? [...sorts] : ['recent'];
	if (index < 0 || index >= current.length) return current;
	const existing = current.findIndex((entry, position) => position !== index && fightSortKey(entry) === fightSortKey(value));
	if (index === 0 && existing > 0) {
		// Champ déjà utilisé plus bas : il remonte en priorité, l'ancien tri principal devient secondaire.
		const oldPrimary = current[0];
		const rest = current.filter((_, position) => position !== 0 && position !== existing);
		return oldPrimary === 'recent' ? [value, ...rest] : [value, oldPrimary, ...rest];
	}
	current[index] = value;
	return current;
}

export function removeFightSort(sorts: readonly FightSort[], index: number): FightSort[] {
	const next = sorts.filter((_, position) => position !== index);
	return next.length ? next : ['recent'];
}

export function fightGroupStats(fight: Pick<Fight, 'participants'>) {
	const levels = fight.participants.map((participant) => participant.level);
	return {
		size: fight.participants.length,
		min: levels.length ? Math.min(...levels) : 0,
		max: levels.length ? Math.max(...levels) : 0
	};
}
