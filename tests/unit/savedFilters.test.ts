import { describe, expect, it } from 'vitest';
import { canonicalLibraryParams, parseLibraryFilters } from '../../src/lib/server/catalogue.js';
import { SAVED_FILTER_NAME_MAX, describeSavedFilter, savedFilterNameSchema, savedFilterSchema, type SavedFilterSummaryFields } from '../../src/lib/savedFilters.js';

const baseFilters: SavedFilterSummaryFields = {
	q: '',
	members: [],
	donjon: '',
	achievements: [],
	author: '',
	version: '',
	composition: 'partielle',
	turnsMin: null,
	turnsMax: null,
	durationMin: null,
	durationMax: null,
	levelMin: null,
	levelMax: null,
	tri: ['recent']
};

describe('filtres enregistrés', () => {
	it('valide et nettoie le nom du filtre', () => {
		expect(savedFilterNameSchema.parse('  Crâ rapide  ')).toBe('Crâ rapide');
		expect(savedFilterNameSchema.safeParse('   ').success).toBe(false);
		expect(savedFilterNameSchema.safeParse('x'.repeat(SAVED_FILTER_NAME_MAX + 1)).success).toBe(false);
		expect(
			savedFilterSchema.parse({
				id: 'id-1',
				name: 'Crâ rapide',
				query: 'member=Cr%C3%A2',
				summary: 'Classes : Crâ',
				created_at: '2026-01-01T00:00:00.000Z'
			}).name
		).toBe('Crâ rapide');
	});

	it('décrit tous les critères actifs et borne le résumé', () => {
		const filters = parseLibraryFilters(new URLSearchParams('q=Koulosse&donjon=caverne-du-koulosse&member=Cr%C3%A2&member=Iop&composition=exacte&achievement=Vaincre+le+Koulosse&auteur=Yatomi&version=3.8.4.9&tours_min=5&tours_max=10&duree_min=2&duree_max=8&niveau_min=20&niveau_max=80&tri=niveau-min-desc'));
		const summary = describeSavedFilter(filters, 'Caverne du Koulosse');
		expect(summary).toContain('Recherche : « Koulosse »');
		expect(summary).toContain('Donjon : Caverne du Koulosse');
		expect(summary).toContain('Composition exacte : Crâ, Iop');
		expect(summary).toContain('Succès : Vaincre le Koulosse');
		expect(summary).toContain('Auteur : Yatomi');
		expect(summary).toContain('Version du jeu : 3.8.4.9');
		expect(summary).toContain('5 à 10 tours');
		expect(summary).toContain('Durée : 2 à 8 min');
		expect(summary).toContain('Niveau du donjon : 20 à 80');
		expect(summary).toContain('Tri :');
		expect(describeSavedFilter({ ...baseFilters, q: 'grange du tournesol affamé', donjon: 'grange-du-tournesol', tri: ['niveau-min-desc'] }, 'Grange du Tournesol Affamé')).toBe('Donjon : Grange du Tournesol Affamé · Tri : Niveau minimum des personnages : plus élevé d’abord');
		expect(describeSavedFilter(baseFilters)).toBe('Tous les combats');
		expect(
			describeSavedFilter({
				...baseFilters,
				q: 'x'.repeat(120),
				members: Array.from({ length: 25 }, (_, i) => `Classe ${i}`)
			}).length
		).toBeLessThanOrEqual(500);
	});

	it('construit une query canonique sans pagination ni tri par défaut', () => {
		const filters = parseLibraryFilters(new URLSearchParams('tri=recent&page=4&member=Iop&member=Cr%C3%A2&version=3.8.4.9&tours_max=10&composition=exacte'));
		const query = canonicalLibraryParams(filters, 1).toString();
		expect(query).toBe('member=Cr%C3%A2&member=Iop&version=3.8.4.9&composition=exacte&tours_max=10');
		expect(canonicalLibraryParams(filters, 2).toString()).toContain('page=2');
	});
});
