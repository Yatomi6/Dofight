import { describe, expect, it } from 'vitest';
import { formatActivityPoint, formatActivityTick, leaderboardRowSchema, parseBestFightCriterion, parseLeaderboardPeriod, parsePublicationRange, publicationActivityPointSchema, publicationRangeLabel } from '../../src/lib/explore.js';
import { readGuideEntryForm } from '../../src/lib/guides.js';

function guideForm(values: Record<string, string>) {
	const form = new FormData();
	for (const [key, value] of Object.entries(values)) form.append(key, value);
	return form;
}

describe('critères, palmarès et chronologie', () => {
	it('valide les critères et périodes avec repli sûr', () => {
		expect(parseBestFightCriterion('tours')).toBe('tours');
		expect(parseBestFightCriterion('favoris')).toBe('duree');
		expect(parseBestFightCriterion(null)).toBe('duree');
		expect(parseLeaderboardPeriod('all')).toBe('all');
		expect(parseLeaderboardPeriod('inconnu')).toBe('week');
		expect(parsePublicationRange('24h')).toBe('24h');
		expect(parsePublicationRange('365d')).toBe('365d');
		expect(parsePublicationRange('7')).toBe('30d');
		expect(parsePublicationRange(null)).toBe('30d');
		expect(publicationRangeLabel('24h')).toBe('24 heures');
	});

	it('formate le graphique d’activité et vérifie les lignes de palmarès', () => {
		expect(publicationActivityPointSchema.parse({ bucket_start: '2026-12-20T13:00:00.000Z', count: '3' }).count).toBe(3);
		expect(publicationActivityPointSchema.safeParse({ bucket_start: '', count: 3 }).success).toBe(false);
		expect(formatActivityTick('2026-12-20T13:00:00.000Z', '24h')).toBe('14h');
		expect(formatActivityTick('2026-12-20T13:00:00.000Z', '30d')).toBe('20/12');
		expect(formatActivityTick('2026-12-20T13:00:00.000Z', '365d')).toContain('26');
		expect(formatActivityPoint('2026-12-20T13:00:00.000Z', '24h')).toContain('14:00');
		expect(formatActivityPoint('2026-12-20T13:00:00.000Z', '30d')).toContain('2026');
		expect(formatActivityTick('invalide', '30d')).toBe('invalide');
		expect(
			leaderboardRowSchema.parse({
				rank_position: '1',
				author_id: 'a',
				display_name: 'Yatomi',
				fight_count: 2,
				dungeon_count: 1,
				achievement_count: 3,
				favorite_count: 1,
				total_duration_seconds: 600
			})
		).toMatchObject({ rank_position: 1, fight_count: 2 });
	});
});

describe('conseils et ressources communautaires', () => {
	it('accepte un conseil valide et une ressource http(s) valide', () => {
		const tip = readGuideEntryForm(
			guideForm({
				kind: 'tip',
				title: 'Astuce boss',
				body: 'Garde ton soin pour la phase finale.',
				url: ''
			})
		);
		expect(tip.success).toBe(true);
		const resource = readGuideEntryForm(
			guideForm({
				kind: 'resource',
				title: 'Guide vidéo',
				body: 'Stratégie complète.',
				url: 'https://exemple.test/guide'
			})
		);
		expect(resource.success).toBe(true);
	});

	it('refuse les conseils trop courts, les URL dangereuses et les champs manquants', () => {
		expect(readGuideEntryForm(guideForm({ kind: 'tip', title: 'Court', body: 'Court', url: '' })).success).toBe(false);
		expect(readGuideEntryForm(guideForm({ kind: 'tip', title: '', body: 'Un conseil assez long pour passer.', url: '' })).success).toBe(false);
		expect(readGuideEntryForm(guideForm({ kind: 'tip', title: 'Lien', body: 'Un conseil avec un lien externe.', url: 'https://exemple.test' })).success).toBe(false);
		expect(readGuideEntryForm(guideForm({ kind: 'resource', title: 'Guide', body: '', url: 'javascript:alert(1)' })).success).toBe(false);
		expect(readGuideEntryForm(guideForm({ kind: 'resource', title: 'Guide', body: '', url: 'https://user:pass@exemple.test' })).success).toBe(false);
		expect(readGuideEntryForm(guideForm({ kind: 'resource', title: 'Guide', body: '', url: 'https://exemple.test/a b' })).success).toBe(false);
		expect(readGuideEntryForm(guideForm({ kind: 'autre', title: 'Guide', body: 'Texte assez long.', url: '' })).success).toBe(false);
	});
});
