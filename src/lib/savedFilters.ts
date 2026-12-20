import { z } from 'zod';
import { fightSortLabel, type CompositionMode, type FightSort } from './catalogue.js';

export const SAVED_FILTER_NAME_MAX = 60;
export const SAVED_FILTER_LIMIT = 30;
export const SAVED_FILTER_QUERY_MAX = 2000;
export const SAVED_FILTER_SUMMARY_MAX = 500;

export const savedFilterSchema = z.object({
	id: z.string(),
	name: z.string(),
	query: z.string(),
	summary: z.string(),
	created_at: z.string()
});
export type SavedFilter = z.infer<typeof savedFilterSchema>;

export const savedFilterNameSchema = z.string().trim().min(1, 'Donne un nom à ton filtre.').max(SAVED_FILTER_NAME_MAX, `Le nom du filtre est limité à ${SAVED_FILTER_NAME_MAX} caractères.`);

export type SavedFilterSummaryFields = {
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

function boundedRange(min: number | null, max: number | null, unit: string, prefix = '') {
	if (min !== null && max !== null) return `${prefix}${min} à ${max} ${unit}`;
	if (min !== null) return `${prefix}≥ ${min} ${unit}`;
	if (max !== null) return `${prefix}≤ ${max} ${unit}`;
	return '';
}

function foldText(value: string) {
	return value
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.toLocaleLowerCase('fr')
		.trim();
}

export function describeSavedFilter(filters: SavedFilterSummaryFields, dungeonTitle = ''): string {
	const parts: string[] = [];
	const dungeon = filters.donjon ? dungeonTitle || filters.donjon : '';
	const qRepeatsDungeon = Boolean(filters.q && dungeon && foldText(filters.q) === foldText(dungeon));
	if (filters.q && !qRepeatsDungeon) parts.push(`Recherche : « ${filters.q} »`);
	if (dungeon) parts.push(`Donjon : ${dungeon}`);
	if (filters.members.length) {
		parts.push(`${filters.composition === 'exacte' ? 'Composition exacte' : 'Classes'} : ${filters.members.join(', ')}`);
	}
	if (filters.achievements.length) parts.push(`Succès : ${filters.achievements.join(', ')}`);
	if (filters.author) parts.push(`Auteur : ${filters.author}`);
	if (filters.version) parts.push(`Version du jeu : ${filters.version}`);
	const defaultSort = filters.tri.length === 1 && filters.tri[0] === 'recent';
	if (filters.tri.length && !defaultSort) parts.push(`Tri : ${filters.tri.map(fightSortLabel).join(' puis ')}`);
	const turns = boundedRange(filters.turnsMin, filters.turnsMax, 'tours');
	if (turns) parts.push(turns);
	const duration = boundedRange(filters.durationMin, filters.durationMax, 'min');
	if (duration) parts.push(`Durée : ${duration}`);
	const level = boundedRange(filters.levelMin, filters.levelMax, '');
	if (level) parts.push(`Niveau du donjon : ${level}`);
	return (parts.join(' · ') || 'Tous les combats').slice(0, SAVED_FILTER_SUMMARY_MAX);
}
