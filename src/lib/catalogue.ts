import { z } from 'zod';

export const fightKinds = ['Donjon', 'Quête', 'Défi'] as const;

// Types réellement proposés sur le site public (les quêtes restent importées en base).
export const PUBLIC_FIGHT_KINDS = ['Donjon'] as const;
export const isPublicFightKind = (kind: string) => (PUBLIC_FIGHT_KINDS as readonly string[]).includes(kind);

export const encounterSchema = z.object({
	id: z.string().regex(/^[a-z0-9-]+$/).max(100),
	title: z.string().min(1).max(160),
	kind: z.enum(fightKinds),
	level: z.number().int().min(1).max(200),
	is_demo: z.boolean()
});

export type Encounter = z.infer<typeof encounterSchema>;

export const bossSchema = z.object({
	id: z.string().regex(/^[a-z0-9-]+$/).max(120),
	encounter_id: z.string().regex(/^[a-z0-9-]+$/).max(100),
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

export const participantSchema = z.object({
	class_id: z.string().optional(),
	name: z.string(),
	level: z.number().int().min(1).max(200),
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
	is_demo: z.boolean(),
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
	boss_details: z.array(bossDetailSchema),
	is_demo: z.boolean()
});
export type FightSuggestion = z.infer<typeof fightSuggestionSchema>;

export const publicStatsSchema = z.object({
	total_fights: z.coerce.number().int().nonnegative(),
	demo_fights: z.coerce.number().int().nonnegative(),
	real_fights: z.coerce.number().int().nonnegative(),
	classes: z.array(z.object({ name: z.string(), count: z.coerce.number().int().nonnegative() }))
});
export type PublicStats = z.infer<typeof publicStatsSchema>;

const statsDungeonSchema = z.object({
	id: z.string(),
	title: z.string(),
	level: z.coerce.number().int().min(1).max(200),
	count: z.coerce.number().int().nonnegative(),
	avg_duration_seconds: z.coerce.number().int().nonnegative()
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
	durations_by_achievement: z.array(statsDurationSchema.extend({ id: z.string(), name: z.string() })),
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
	bosses: z.array(z.string()),
	boss_details: z.array(bossDetailSchema),
	achievements: z.array(z.string()),
	achievement_details: z.array(achievementDetailSchema).optional(),
	encounter_id: z.string(),
	author_id: z.string().nullable().optional(),
	author_name: z.string().nullable().optional(),
	created_at: z.string()
});

export type Fight = z.infer<typeof fightSchema>;

export const filterSchema = z.object({
	q: z.string().trim().max(120).default(''),
	donjon: z.string().trim().regex(/^[a-z0-9-]*$/).max(100).default(''),
	achievement: z.string().trim().max(160).default('')
});

export type Filters = z.infer<typeof filterSchema> & { members: string[] };

export const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('fr');

const publicationDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Paris' });
const publicationTime = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Europe/Paris' });

export function formatDate(value: string) {
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? '' : publicationDate.format(date);
}

export function formatPublicationDate(value: string) {
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? '' : `${publicationDate.format(date)} à ${publicationTime.format(date)}`;
}

const publicationDateTime = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Paris' });

export function formatDateTime(value: string) {
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? value : publicationDateTime.format(date);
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
	return isPublicFightKind(fight.kind) ? fight.boss_details.find((boss) => boss.image)?.image ?? null : null;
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

export function videoEmbedUrl(value: string) {
	const source = videoSource(value);
	if (source?.provider === 'youtube') return `https://www.youtube-nocookie.com/embed/${source.id}`;
	if (source?.provider === 'dailymotion') return `https://www.dailymotion.com/embed/video/${source.id}`;
	return null;
}

export const fightSorts = ['recent', 'ancien', 'groupe-desc', 'groupe-asc', 'niveau-min-desc', 'niveau-min-asc', 'niveau-max-desc', 'niveau-max-asc'] as const;
export type FightSort = (typeof fightSorts)[number];
export const parseFightSort = (value: string | null | undefined): FightSort =>
	(fightSorts as readonly string[]).includes(value ?? '') ? (value as FightSort) : 'recent';

export function fightGroupStats(fight: Pick<Fight, 'participants'>) {
	const levels = fight.participants.map((participant) => participant.level);
	return {
		size: fight.participants.length,
		min: levels.length ? Math.min(...levels) : 0,
		max: levels.length ? Math.max(...levels) : 0
	};
}

export function sortFights(fights: Fight[], sort: FightSort) {
	const timestamp = (fight: Fight) => {
		const time = Date.parse(fight.created_at);
		return Number.isNaN(time) ? 0 : time;
	};
	const compare = (a: Fight, b: Fight) => {
		if (sort === 'recent' || sort === 'ancien') {
			return (timestamp(a) - timestamp(b)) * (sort === 'ancien' ? 1 : -1);
		}
		const left = fightGroupStats(a);
		const right = fightGroupStats(b);
		if (sort === 'groupe-desc') return right.size - left.size;
		if (sort === 'groupe-asc') return left.size - right.size;
		if (sort === 'niveau-min-desc') return right.min - left.min;
		if (sort === 'niveau-min-asc') return left.min - right.min;
		if (sort === 'niveau-max-desc') return right.max - left.max;
		return left.max - right.max;
	};
	return [...fights].sort((a, b) =>
		compare(a, b) ||
		(sort === 'ancien' ? timestamp(a) - timestamp(b) : timestamp(b) - timestamp(a)) ||
		a.id.localeCompare(b.id)
	);
}

export function filterFights(fights: Fight[], filters: Filters) {
	const query = normalize(filters.q);
	return fights.filter((fight) =>
		(!filters.members.length || filters.members.every((member) => fight.team.includes(member))) &&
		(!filters.donjon || fight.encounter_id === filters.donjon) &&
		(!filters.achievement || fight.achievements.includes(filters.achievement)) &&
		normalize([fight.title, ...fight.bosses, ...fight.boss_details.map((boss) => boss.name)].join(' ')).includes(query)
	);
}
