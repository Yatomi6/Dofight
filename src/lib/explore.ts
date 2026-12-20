import { z } from 'zod';

export const BEST_FIGHT_CRITERIA = [
	{ value: 'duree', label: 'Durée la plus courte', description: 'Classement par temps de combat le plus court.' },
	{ value: 'tours', label: 'Moins de tours', description: 'Classement par nombre de tours le plus faible.' },
	{
		value: 'niveau',
		label: 'Niveau le plus bas',
		description: 'Classement par niveau minimum des personnages le plus bas.'
	},
	{ value: 'recent', label: 'Plus récents', description: 'Classement par date de publication la plus récente.' }
] as const;
export type BestFightCriterion = (typeof BEST_FIGHT_CRITERIA)[number]['value'];
export const bestFightCriterionValues = BEST_FIGHT_CRITERIA.map((entry) => entry.value) as readonly BestFightCriterion[];

export function parseBestFightCriterion(value: string | null | undefined): BestFightCriterion {
	return typeof value === 'string' && (bestFightCriterionValues as readonly string[]).includes(value) ? (value as BestFightCriterion) : 'duree';
}

export const LEADERBOARD_PERIODS = [
	{ value: 'week', label: 'Semaine', description: '7 derniers jours' },
	{ value: 'month', label: 'Mois', description: '30 derniers jours' },
	{ value: 'year', label: 'Année', description: '12 mois glissants' },
	{ value: 'all', label: 'Tout temps', description: 'Depuis le début' }
] as const;
export type LeaderboardPeriod = (typeof LEADERBOARD_PERIODS)[number]['value'];
export const leaderboardPeriodValues = LEADERBOARD_PERIODS.map((entry) => entry.value) as readonly LeaderboardPeriod[];

export function parseLeaderboardPeriod(value: string | null | undefined): LeaderboardPeriod {
	return typeof value === 'string' && (leaderboardPeriodValues as readonly string[]).includes(value) ? (value as LeaderboardPeriod) : 'week';
}

export const PUBLICATION_RANGE_OPTIONS = [
	{ value: '24h', label: '24 heures' },
	{ value: '30d', label: '30 jours' },
	{ value: '365d', label: '365 jours' }
] as const;
export type PublicationRange = (typeof PUBLICATION_RANGE_OPTIONS)[number]['value'];
export const publicationRangeValues = PUBLICATION_RANGE_OPTIONS.map((option) => option.value) as readonly PublicationRange[];
export const DEFAULT_PUBLICATION_RANGE: PublicationRange = '30d';

export function parsePublicationRange(value: string | null | undefined): PublicationRange {
	return typeof value === 'string' && (publicationRangeValues as readonly string[]).includes(value) ? (value as PublicationRange) : DEFAULT_PUBLICATION_RANGE;
}

export function publicationRangeLabel(range: PublicationRange) {
	return PUBLICATION_RANGE_OPTIONS.find((option) => option.value === range)?.label ?? range;
}

const countNumber = z.coerce.number().int().nonnegative();

export const leaderboardRowSchema = z.object({
	rank_position: countNumber,
	author_id: z.string(),
	display_name: z.string(),
	author_avatar_url: z.string().nullable().default(null),
	fight_count: countNumber,
	dungeon_count: countNumber,
	achievement_count: countNumber,
	favorite_count: countNumber,
	total_duration_seconds: countNumber
});
export type LeaderboardRow = z.infer<typeof leaderboardRowSchema>;

export const publicationActivityPointSchema = z.object({
	bucket_start: z.string().min(1),
	count: countNumber
});
export type PublicationActivityPoint = z.infer<typeof publicationActivityPointSchema>;

export type PublicAchievement = {
	id: string;
	encounter_id: string;
	name: string;
	image: string | null;
	encounter_title: string;
};

export const publicAchievementSchema = z.object({
	id: z.string(),
	encounter_id: z.string(),
	name: z.string(),
	image: z.string().nullable().default(null),
	encounter_title: z.string(),
	total_count: countNumber
});

const activityHour = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', hourCycle: 'h23', timeZone: 'Europe/Paris' });
const activityDayMonth = new Intl.DateTimeFormat('fr-FR', {
	day: '2-digit',
	month: '2-digit',
	timeZone: 'Europe/Paris'
});
const activityMonthYear = new Intl.DateTimeFormat('fr-FR', {
	month: 'short',
	year: '2-digit',
	timeZone: 'Europe/Paris'
});
const activityHourPoint = new Intl.DateTimeFormat('fr-FR', {
	day: 'numeric',
	month: 'short',
	hour: '2-digit',
	minute: '2-digit',
	hourCycle: 'h23',
	timeZone: 'Europe/Paris'
});
const activityDatePoint = new Intl.DateTimeFormat('fr-FR', {
	day: 'numeric',
	month: 'long',
	year: 'numeric',
	timeZone: 'Europe/Paris'
});

function parseActivityDate(value: string) {
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? null : date;
}

export function formatActivityTick(value: string, range: PublicationRange) {
	const date = parseActivityDate(value);
	if (!date) return value;
	if (range === '24h') return activityHour.format(date).replace(/\s+/g, '');
	if (range === '365d') return activityMonthYear.format(date).replace('.', '');
	return activityDayMonth.format(date);
}

export function formatActivityPoint(value: string, range: PublicationRange) {
	const date = parseActivityDate(value);
	if (!date) return value;
	return range === '24h' ? activityHourPoint.format(date) : activityDatePoint.format(date);
}
