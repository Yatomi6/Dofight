import { describe, expect, it } from 'vitest';
import { formatDuration, formatPublicationDate, parseFightSorts, publicStatisticsSchema } from '../../src/lib/catalogue.js';
import { getDungeonDetails, listFightsPage, listSitemapData, parseLibraryFilters } from '../../src/lib/server/catalogue.js';

const offline = null;

describe('filtres et tris de la bibliothèque', () => {
	it('déduplique et trie les classes répétées dans l’URL', () => {
		const filters = parseLibraryFilters(new URLSearchParams('member=Pandawa&member=Cr%C3%A2&member=Pandawa&q=brume'));
		expect(filters.members).toEqual(['Crâ', 'Pandawa']);
		expect(filters.q).toBe('brume');
	});

	it('garde un seul tri par champ, dans l’ordre de priorité', () => {
		expect(parseFightSorts([])).toEqual(['recent']);
		expect(parseFightSorts(['inconnu'])).toEqual(['recent']);
		expect(parseFightSorts(['groupe-desc', 'groupe-asc', 'niveau-min-desc'])).toEqual(['groupe-desc', 'niveau-min-desc']);
	});

	it('filtre les combats publics par classe, donjon, succès et texte de boss', async () => {
		const all = await listFightsPage(offline, parseLibraryFilters(new URLSearchParams()), 1);
		expect(all.fights.map((fight) => fight.id)).toEqual(['caverne-de-givre', 'gardien-des-brumes']);

		const pandawa = await listFightsPage(offline, parseLibraryFilters(new URLSearchParams('member=Pandawa')), 1);
		expect(pandawa.fights.map((fight) => fight.id)).toEqual(['gardien-des-brumes']);

		const intersection = await listFightsPage(offline, parseLibraryFilters(new URLSearchParams('member=Pandawa&member=F%C3%A9ca')), 1);
		expect(intersection.fights).toEqual([]);
		const shared = await listFightsPage(offline, parseLibraryFilters(new URLSearchParams('member=Pandawa&member=Cr%C3%A2')), 1);
		expect(shared.fights.map((fight) => fight.id)).toEqual(['gardien-des-brumes']);

		const achievement = await listFightsPage(offline, parseLibraryFilters(new URLSearchParams('donjon=caverne-de-givre&achievement=Briseur+de+glace')), 1);
		expect(achievement.fights.map((fight) => fight.id)).toEqual(['caverne-de-givre']);

		const boss = await listFightsPage(offline, parseLibraryFilters(new URLSearchParams('q=givre-mort')), 1);
		expect(boss.fights.map((fight) => fight.id)).toEqual(['caverne-de-givre']);
	});

	it('trie par nombre de personnages décroissant', async () => {
		const sorted = await listFightsPage(offline, parseLibraryFilters(new URLSearchParams('tri=groupe-desc')), 1);
		expect(sorted.fights.map((fight) => fight.id)).toEqual(['gardien-des-brumes', 'caverne-de-givre']);
	});

	it('expose les succès du donjon dans le repli local', async () => {
		const details = await getDungeonDetails(offline, 'caverne-de-givre', true);
		expect(details?.achievements.map((achievement) => achievement.name)).toEqual(['Briseur de glace']);
	});

	it('prépare les URL du plan du site avec les combats et auteurs publics', async () => {
		const sitemap = await listSitemapData(offline);
		expect(sitemap.fights.map((fight) => fight.id)).toEqual(['gardien-des-brumes', 'caverne-de-givre']);
		expect(sitemap.authors.map((author) => author.id)).toEqual(['00000000-0000-4000-8000-000000000001']);
	});

	it('formate les durées longues', () => {
		expect(formatDuration(3725)).toBe('1 h 2 min 5 s');
	});

	it('formate les dates de publication en jour/mois/année heure:minute:seconde', () => {
		expect(formatPublicationDate('2025-01-15T10:00:00.000Z')).toBe('15/01/2025 11:00:00');
		expect(formatPublicationDate('2025-07-01T09:05:07.000Z')).toBe('01/07/2025 11:05:07');
		expect(formatPublicationDate('date-invalide')).toBe('');
	});

	it('accepte les icônes des boss dans les donjons les plus publiés', () => {
		const stats = publicStatisticsSchema.parse({
			total_fights: 1, demo_fights: 0, real_fights: 1, classes: [], avg_duration_seconds: 60,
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
