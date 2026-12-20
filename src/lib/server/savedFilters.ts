import { z } from 'zod';
import {
	SAVED_FILTER_QUERY_MAX,
	describeSavedFilter,
	savedFilterNameSchema,
	savedFilterSchema,
	type SavedFilter
} from '../savedFilters.js';
import {
	canonicalLibraryParams,
	getDungeonDetails,
	listLibraryGameVersions,
	parseLibraryFilters,
	sanitizeLibraryFilters
} from './catalogue.js';

export type SavedFiltersLoad = { filters: SavedFilter[]; unavailable: boolean };
export type SavedFilterMutation = { ok: true; message: string } | { ok: false; status: number; message: string };

export async function listSavedFilters(supabase: App.Locals['supabase'], userId: string): Promise<SavedFiltersLoad> {
	if (!supabase) return { filters: [], unavailable: false };
	const { data, error: failure } = await supabase.from('saved_filters')
		.select('id,name,query,summary,created_at')
		.eq('user_id', userId)
		.order('created_at', { ascending: false })
		.order('id', { ascending: true })
		.limit(30);
	if (failure) {
		console.warn('Filtres enregistrés indisponibles :', failure.message);
		return { filters: [], unavailable: true };
	}
	return { filters: z.array(savedFilterSchema).parse(data ?? []), unavailable: false };
}

export async function normalizeSavedFilterQuery(
	supabase: App.Locals['supabase'],
	rawQuery: string
): Promise<{ query: string; summary: string } | { message: string; status?: number }> {
	if (rawQuery.length > SAVED_FILTER_QUERY_MAX) return { message: 'Ce filtre est trop long pour être enregistré.' };
	const filters = parseLibraryFilters(new URLSearchParams(rawQuery));
	let dungeonTitle = '';
	if (filters.donjon) {
		const details = await getDungeonDetails(supabase, filters.donjon);
		if (!details) return { message: 'Le donjon de ce filtre est introuvable.' };
		dungeonTitle = details.encounter.title;
		sanitizeLibraryFilters(filters, details.achievements.map((achievement) => achievement.name));
	} else {
		sanitizeLibraryFilters(filters, []);
	}
	if (filters.version) {
		let versions: string[];
		try {
			versions = await listLibraryGameVersions(supabase);
		} catch {
			return { message: 'Les versions du jeu sont temporairement indisponibles. Réessaie plus tard.', status: 503 };
		}
		if (!versions.includes(filters.version)) {
			return { message: 'Cette version du jeu n’est utilisée par aucun combat de la bibliothèque.' };
		}
	}
	const canonical = canonicalLibraryParams(filters, 1).toString();
	if (!canonical) return { message: 'Choisis au moins un critère avant d’enregistrer un filtre.' };
	return { query: canonical, summary: describeSavedFilter(filters, dungeonTitle) };
}

export async function createSavedFilter(
	supabase: App.Locals['supabase'],
	userId: string,
	rawName: string,
	rawQuery: string
): Promise<SavedFilterMutation> {
	if (!supabase) return { ok: false, status: 503, message: 'Les filtres enregistrés sont temporairement indisponibles.' };
	const nameResult = savedFilterNameSchema.safeParse(rawName);
	if (!nameResult.success) {
		return { ok: false, status: 400, message: nameResult.error.issues[0]?.message ?? 'Nom de filtre invalide.' };
	}
	const normalized = await normalizeSavedFilterQuery(supabase, rawQuery);
	if ('message' in normalized) return { ok: false, status: normalized.status ?? 400, message: normalized.message };
	const { error: failure } = await supabase.from('saved_filters').insert({
		user_id: userId,
		name: nameResult.data,
		query: normalized.query,
		summary: normalized.summary
	});
	if (failure) {
		const text = failure.message ?? '';
		if (failure.code === '23505' || text.includes('saved_filters_user_name_unique')) {
			return { ok: false, status: 409, message: 'Un filtre porte déjà ce nom.' };
		}
		if (text.includes('LIMIT_REACHED')) {
			return { ok: false, status: 409, message: 'Tu as atteint la limite de 30 filtres enregistrés.' };
		}
		if (text.includes('EMPTY_FILTER')) {
			return { ok: false, status: 400, message: 'Choisis au moins un critère avant d’enregistrer un filtre.' };
		}
		if (text.includes('AUTH_REQUIRED')) {
			return { ok: false, status: 401, message: 'Connecte-toi pour enregistrer un filtre.' };
		}
		if (text.includes('INVALID_NAME') || text.includes('INVALID_FILTER')) {
			return { ok: false, status: 400, message: 'Vérifie le nom et les critères de ce filtre.' };
		}
		return { ok: false, status: 503, message: 'Impossible d’enregistrer ce filtre. Réessaie plus tard.' };
	}
	return { ok: true, message: 'Filtre enregistré.' };
}

export async function deleteSavedFilter(
	supabase: App.Locals['supabase'],
	userId: string,
	id: string
): Promise<SavedFilterMutation> {
	if (!supabase) return { ok: false, status: 503, message: 'Les filtres enregistrés sont temporairement indisponibles.' };
	const parsed = z.uuid().safeParse(id);
	if (!parsed.success) return { ok: false, status: 400, message: 'Filtre invalide.' };
	const { error: failure } = await supabase.from('saved_filters').delete()
		.eq('user_id', userId).eq('id', parsed.data);
	if (failure) return { ok: false, status: 503, message: 'Impossible de supprimer ce filtre. Réessaie plus tard.' };
	return { ok: true, message: 'Filtre supprimé.' };
}
