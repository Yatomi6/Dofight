import { z } from 'zod';

export const BEST_FIGHT_CRITERIA = [
	{ value: 'duree', label: 'Durée la plus courte', description: 'Classement par temps de combat le plus court.' },
	{ value: 'tours', label: 'Moins de tours', description: 'Classement par nombre de tours le plus faible.' },
	{ value: 'niveau', label: 'Niveau le plus bas', description: 'Classement par niveau minimum des personnages le plus bas.' },
	{ value: 'recent', label: 'Plus récents', description: 'Classement par date de publication la plus récente.' }
] as const;
export type BestFightCriterion = (typeof BEST_FIGHT_CRITERIA)[number]['value'];
export const bestFightCriterionValues = BEST_FIGHT_CRITERIA.map((entry) => entry.value) as readonly BestFightCriterion[];

export function parseBestFightCriterion(value: string | null | undefined): BestFightCriterion {
	return typeof value === 'string' && (bestFightCriterionValues as readonly string[]).includes(value)
		? value as BestFightCriterion
		: 'duree';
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
	return typeof value === 'string' && (leaderboardPeriodValues as readonly string[]).includes(value)
		? value as LeaderboardPeriod
		: 'week';
}

export const TIMELINE_MONTH_OPTIONS = [6, 12, 24] as const;
export const DEFAULT_TIMELINE_MONTHS = 12;

export function parseTimelineMonths(value: string | null | undefined): number {
	const raw = Number(value);
	return (TIMELINE_MONTH_OPTIONS as readonly number[]).includes(raw) ? raw : DEFAULT_TIMELINE_MONTHS;
}

const countNumber = z.coerce.number().int().nonnegative();

export const leaderboardRowSchema = z.object({
	rank_position: countNumber,
	author_id: z.string(),
	display_name: z.string(),
	fight_count: countNumber,
	dungeon_count: countNumber,
	achievement_count: countNumber,
	favorite_count: countNumber,
	total_duration_seconds: countNumber
});
export type LeaderboardRow = z.infer<typeof leaderboardRowSchema>;

export const timelinePointSchema = z.object({
	month: z.string().regex(/^\d{4}-\d{2}$/),
	count: countNumber
});
export type TimelinePoint = z.infer<typeof timelinePointSchema>;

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

const monthShort = new Intl.DateTimeFormat('fr-FR', { month: 'short', year: '2-digit', timeZone: 'UTC' });
const monthLong = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });

function parseMonthValue(value: string) {
	const match = value.match(/^(\d{4})-(\d{2})$/);
	if (!match) return null;
	const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1));
	return Number.isNaN(date.getTime()) ? null : date;
}

export function formatMonthShort(value: string) {
	const date = parseMonthValue(value);
	return date ? monthShort.format(date).replace('.', '') : value;
}

export function formatMonthLong(value: string) {
	const date = parseMonthValue(value);
	return date ? monthLong.format(date) : value;
}
