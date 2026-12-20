import { normalize, type CompositionMode, type Fight, type FightSuggestion, type FightSort } from './catalogue.js';

export type FilterChanges = {
	q?: string;
	members?: string[];
	donjon?: string;
	achievements?: string[];
	author?: string;
	version?: string;
	composition?: CompositionMode;
	turnsMin?: number | null;
	turnsMax?: number | null;
	durationMin?: number | null;
	durationMax?: number | null;
	levelMin?: number | null;
	levelMax?: number | null;
	tri?: FightSort[];
	page?: number;
};

export type LibraryFiltersState = {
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

export type LibrarySearchResponse = {
	fights: Fight[];
	total: number;
	page: number;
	totalPages: number;
	limit: number;
	suggestions: FightSuggestion[];
	suggestionTotal: number;
	selectedDungeon: { id: string; title: string } | null;
	dungeonAchievements: string[];
	dungeonAchievementImages: Record<string, string>;
	filters: LibraryFiltersState;
};

export type LibraryFormState = {
	q: string;
	donjon: string;
	members: string[];
	achievements: string[];
	author: string;
	version: string;
	composition: CompositionMode;
	bounds: Record<BoundField, string>;
	sorts: readonly FightSort[];
};

export const boundRules = {
	turnsMin: { min: 1, max: 1000 },
	turnsMax: { min: 1, max: 1000 },
	durationMin: { min: 0, max: 1440 },
	durationMax: { min: 0, max: 1440 },
	levelMin: { min: 1, max: 200 },
	levelMax: { min: 1, max: 200 }
} as const;
export type BoundField = keyof typeof boundRules;

export const boundInput = (value: number | null) => (value === null ? '' : String(value));

export function parseBoundInput(value: string, field: BoundField): number | null {
	const trimmed = value.trim();
	if (!/^\d+$/.test(trimmed)) return null;
	const number = Number(trimmed);
	const { min, max } = boundRules[field];
	return Number.isInteger(number) && number >= min && number <= max ? number : null;
}

export function suggestionsFromFights(fights: Fight[]) {
	const seen = new Set<string>();
	const result: FightSuggestion[] = [];
	for (const fight of fights) {
		if (seen.has(fight.encounter_id)) continue;
		seen.add(fight.encounter_id);
		result.push({
			id: fight.id,
			title: fight.title,
			level: fight.level,
			encounter_id: fight.encounter_id,
			boss_details: fight.boss_details ?? []
		});
	}
	return result;
}

export function sortMembers(values: string[]) {
	return [...new Set(values.map((value) => value.trim()).filter((value) => value.length > 0 && value.length <= 80))].sort((a, b) => a.localeCompare(b, 'fr')).slice(0, 25);
}

export function sortAchievements(values: string[]) {
	return [...new Set(values.map((value) => value.trim()).filter((value) => value.length > 0 && value.length <= 160))].sort((a, b) => a.localeCompare(b, 'fr')).slice(0, 25);
}

function appendSortParams(params: URLSearchParams, values: readonly FightSort[]) {
	if (values.length === 1 && values[0] === 'recent') return;
	for (const value of values) params.append('tri', value);
}

const boundParams: Record<BoundField, string> = {
	turnsMin: 'tours_min',
	turnsMax: 'tours_max',
	durationMin: 'duree_min',
	durationMax: 'duree_max',
	levelMin: 'niveau_min',
	levelMax: 'niveau_max'
};

// Construit l'URL canonique de la bibliothèque à partir de l'état du formulaire et de modifications ponctuelles.
export function buildLibraryUrl(base: { pathname: string; origin: string }, state: LibraryFormState, changes: FilterChanges = {}): URL {
	const params = new URLSearchParams();
	const q = (changes.q ?? state.q).trim().slice(0, 120);
	if (q) params.set('q', q);
	const members = sortMembers(changes.members ?? state.members);
	for (const member of members) params.append('member', member);
	const donjon = changes.donjon ?? state.donjon;
	if (donjon) params.set('donjon', donjon);
	const achievements = donjon ? sortAchievements(changes.achievements ?? state.achievements) : [];
	for (const achievement of achievements) params.append('achievement', achievement);
	const author = (changes.author ?? state.author).trim().slice(0, 80);
	if (author) params.set('auteur', author);
	const version = (changes.version ?? state.version).trim();
	if (version) params.set('version', version);
	const composition = changes.composition ?? state.composition;
	if (members.length && composition === 'exacte') params.set('composition', 'exacte');
	for (const field of Object.keys(boundRules) as BoundField[]) {
		const value = changes[field] !== undefined ? changes[field] : parseBoundInput(state.bounds[field], field);
		if (value !== null && value !== undefined) params.set(boundParams[field], String(value));
	}
	appendSortParams(params, changes.tri ?? state.sorts);
	if (changes.page && changes.page > 1) params.set('page', String(changes.page));
	const search = params.toString();
	return new URL(base.pathname + (search ? '?' + search : ''), base.origin);
}

// Clé de cache normalisée (casse, accents, espaces) pour les recherches texte et auteur.
export function librarySearchCacheKey(apiUrl: string): string {
	const url = new URL(apiUrl, 'http://localhost');
	const q = url.searchParams.get('q');
	if (q) url.searchParams.set('q', normalize(q));
	const author = url.searchParams.get('auteur');
	if (author) url.searchParams.set('auteur', normalize(author));
	return url.pathname + url.search;
}
