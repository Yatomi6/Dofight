import { describe, expect, it } from 'vitest';
import { encounterSchema, fightSchema, formatDuration, formatPublicationDate, parseFightSorts, publicStatisticsSchema, publicStatsSchema } from '../../src/lib/catalogue.js';
import {
	getDungeonDetails, getFight, getPublicStatistics, getPublicStats, listAuthorFights, listClasses,
	listFightsPage, listLatestFights, listReferences, listSitemapData, parseLibraryFilters, parsePageParam,
	searchDungeons
} from '../../src/lib/server/catalogue.js';

const offline = null;

describe('filtres et tris de la bibliothèque', () => {
	it('déduplique et trie les classes répétées dans l’URL', () => {
		const filters = parseLibraryFilters(new URLSearchParams('member=Pandawa&member=Cr%C3%A2&member=Pandawa&q=brume'));
		expect(filters.members).toEqual(['Crâ', 'Pandawa']);
		expect(filters.q).toBe('brume');
	});

	it('borne le numéro de page demandé', () => {
		expect(parsePageParam(new URLSearchParams())).toBe(1);
		expect(parsePageParam(new URLSearchParams('page=0'))).toBe(1);
		expect(parsePageParam(new URLSearchParams('page=3'))).toBe(3);
		expect(parsePageParam(new URLSearchParams('page=99999'))).toBe(10000);
	});

	it('garde un seul tri par champ, dans l’ordre de priorité', () => {
		expect(parseFightSorts([])).toEqual(['recent']);
		expect(parseFightSorts(['inconnu'])).toEqual(['recent']);
		expect(parseFightSorts(['groupe-desc', 'groupe-asc', 'niveau-min-desc'])).toEqual(['groupe-desc', 'niveau-min-desc']);
	});
});

describe('absence de Supabase', () => {
	it('renvoie des listes et statistiques vides sans catalogue de démonstration', async () => {
		const filters = parseLibraryFilters(new URLSearchParams());
		expect(await listFightsPage(offline, filters, 1)).toEqual({ fights: [], total: 0, page: 1 });
		expect(await listLatestFights(offline)).toEqual([]);
		expect(await listAuthorFights(offline, '22222222-2222-4222-8222-222222222222')).toEqual([]);
		expect(await getFight(offline, 'combat-inconnu')).toBeUndefined();
		expect(await listClasses(offline)).toEqual([]);
		expect(await searchDungeons(offline, 'Koulosse')).toEqual({ dungeons: [], total: 0 });
		expect(await getDungeonDetails(offline, 'grange-du-tournesol')).toBeUndefined();
		expect(await getPublicStats(offline)).toEqual({ total_fights: 0, classes: [] });
		expect(await getPublicStatistics(offline)).toMatchObject({
			total_fights: 0,
			classes: [],
			avg_duration_seconds: 0,
			top_dungeons: [],
			durations_by_dungeon: [],
			durations_by_class: [],
			durations_by_achievement: [],
			durations_by_group_size: [],
			durations_by_level: []
		});
		expect(await listSitemapData(offline)).toEqual({ fights: [], authors: [] });
		expect(await listReferences(offline)).toEqual({ classes: [], encounters: [], bosses: [], achievements: [] });
	});
});

describe('schémas publics', () => {
	it('accepte les rencontres et combats sans champ de démonstration', () => {
		const encounter = encounterSchema.parse({ id: 'grange-du-tournesol', title: 'Grange du Tournesol Affamé', kind: 'Donjon', level: 20 });
		expect(encounter.id).toBe('grange-du-tournesol');
		const fight = fightSchema.parse({
			id: 'combat-grange-tournesol', title: 'Grange du Tournesol Affamé', kind: 'Donjon', level: 20,
			team: ['Pandawa'], participants: [{ class_id: 'pandawa', name: 'Pandawa', level: 200, stuff: null }],
			turns: 8, duration_seconds: 240, video_url: 'https://exemple.test/combat.mp4',
			description: 'Combat.', bosses: [], boss_details: [], achievements: [],
			encounter_id: 'grange-du-tournesol', author_id: null, author_name: null, created_at: '2025-01-15T10:00:00.000Z'
		});
		expect(fight.team).toEqual(['Pandawa']);
	});

	it('accepte les statistiques publiques sans compteurs de démonstration', () => {
		expect(publicStatsSchema.parse({ total_fights: 1, classes: [] })).toEqual({ total_fights: 1, classes: [] });
		const stats = publicStatisticsSchema.parse({
			total_fights: 1, classes: [], avg_duration_seconds: 60,
			top_dungeons: [{
				id: 'grange-du-tournesol', title: 'Grange du Tournesol Affamé', level: 20,
				count: 1, avg_duration_seconds: 60,
				bosses: [{ name: 'Tournesol Affamé', image: 'https://example.test/boss.png' }]
			}],
			durations_by_dungeon: [], durations_by_class: [], durations_by_achievement: [],
			durations_by_group_size: [], durations_by_level: []
		});
		expect(stats.top_dungeons[0].bosses[0].name).toBe('Tournesol Affamé');
	});
});

describe('formatage', () => {
	it('formate les durées longues', () => {
		expect(formatDuration(3725)).toBe('1 h 2 min 5 s');
	});

	it('formate les dates de publication en jour/mois/année heure:minute:seconde', () => {
		expect(formatPublicationDate('2025-01-15T10:00:00.000Z')).toBe('15/01/2025 11:00:00');
		expect(formatPublicationDate('2025-07-01T09:05:07.000Z')).toBe('01/07/2025 11:05:07');
		expect(formatPublicationDate('date-invalide')).toBe('');
	});
});
