import { describe, expect, it, vi } from 'vitest';
import { clampParticipantLevel, encounterSchema, fightSchema, formatDuration, formatPublicationDate, gameVersionSchema, initialGameVersion, isPublicFightKind, isValidParticipantLevel, LATEST_GAME_VERSION, normalizeGameVersionInput, normalizeParticipantLevelInput, parseFightSorts, publicStatisticsSchema, publicStatsSchema } from '../../src/lib/catalogue.js';
import { getDungeonDetails, getFight, getPublicStatistics, getPublicStats, listAuthorFights, listClasses, listFavoriteFights, listFightsPage, listLatestFights, listLibraryGameVersions, listReferences, listSitemapData, parseLibraryFilters, parsePageParam, sanitizeLibraryFilters, searchDungeons } from '../../src/lib/server/catalogue.js';
import { videoEmbedUrl } from '../../src/lib/catalogue.js';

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

	it('lit les succès multiples, l’auteur, la composition et les fourchettes', () => {
		const filters = parseLibraryFilters(new URLSearchParams('donjon=caverne&achievement=b&achievement=a&achievement=b&auteur=Y%C3%A1tomi&version=3.8.4.9&member=Cr%C3%A2&member=Iop&composition=exacte&tours_min=5&tours_max=10&duree_min=2&duree_max=8&niveau_min=20&niveau_max=80'));
		expect(filters.achievements).toEqual(['a', 'b']);
		expect(filters.author).toBe('Yátomi');
		expect(filters.version).toBe('3.8.4.9');
		expect(filters.composition).toBe('exacte');
		expect(filters).toMatchObject({
			turnsMin: 5,
			turnsMax: 10,
			durationMin: 2,
			durationMax: 8,
			levelMin: 20,
			levelMax: 80
		});
	});

	it('ignore les bornes invalides et la composition exacte sans classe', () => {
		const filters = parseLibraryFilters(new URLSearchParams('version=abc&tours_min=0&tours_max=abc&duree_min=1441&duree_max=-1&niveau_min=201&niveau_max=80&composition=exacte'));
		expect(filters.turnsMin).toBeNull();
		expect(filters.turnsMax).toBeNull();
		expect(filters.durationMin).toBeNull();
		expect(filters.durationMax).toBeNull();
		expect(filters.levelMin).toBeNull();
		expect(filters.levelMax).toBe(80);
		expect(filters.version).toBe('');
		expect(filters.composition).toBe('partielle');
	});

	it('retire les succès hors donjon et la composition exacte sans classes', () => {
		const filters = parseLibraryFilters(new URLSearchParams('donjon=donjon-a&achievement=bon&achievement=inconnu&member=Iop&composition=exacte'));
		sanitizeLibraryFilters(filters, ['bon']);
		expect(filters.achievements).toEqual(['bon']);
		expect(filters.composition).toBe('exacte');
		const noDungeon = parseLibraryFilters(new URLSearchParams('achievement=bon&member=Iop'));
		sanitizeLibraryFilters(noDungeon, ['bon']);
		expect(noDungeon.achievements).toEqual([]);
	});
});

describe('lecteur vidéo', () => {
	it('ajoute le timecode de départ aux lecteurs intégrés', () => {
		expect(videoEmbedUrl('https://www.youtube.com/watch?v=abc12345', 90)).toBe('https://www.youtube-nocookie.com/embed/abc12345?start=90&autoplay=1');
		expect(videoEmbedUrl('https://www.dailymotion.com/video/x123abc', 45)).toBe('https://www.dailymotion.com/embed/video/x123abc?start=45&autoplay=1');
		expect(videoEmbedUrl('https://www.youtube.com/watch?v=abc12345')).toBe('https://www.youtube-nocookie.com/embed/abc12345');
	});
});

describe('absence de Supabase', () => {
	it('renvoie des listes et statistiques vides sans catalogue de démonstration', async () => {
		const filters = parseLibraryFilters(new URLSearchParams());
		expect(await listFightsPage(offline, filters, 1)).toEqual({ fights: [], total: 0, page: 1 });
		expect(await listLatestFights(offline)).toEqual([]);
		expect(await listAuthorFights(offline, '22222222-2222-4222-8222-222222222222')).toEqual([]);
		expect(await listFavoriteFights(offline, ['combat-grange-tournesol'])).toEqual([]);
		expect(await getFight(offline, 'combat-inconnu')).toBeUndefined();
		expect(await listClasses(offline)).toEqual([]);
		expect(await listLibraryGameVersions(offline)).toEqual([]);
		const versionFailure = { rpc: vi.fn(async () => ({ data: null, error: { message: 'boom' } })) };
		await expect(listLibraryGameVersions(versionFailure as never)).rejects.toMatchObject({ status: 503 });
		const versionShape = { rpc: vi.fn(async () => ({ data: 'pas-un-tableau', error: null })) };
		await expect(listLibraryGameVersions(versionShape as never)).rejects.toMatchObject({ status: 503 });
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

describe('niveau d’un personnage', () => {
	it('borne le niveau entre 1 et 200', () => {
		expect(isValidParticipantLevel(1)).toBe(true);
		expect(isValidParticipantLevel(200)).toBe(true);
		expect(isValidParticipantLevel(0)).toBe(false);
		expect(isValidParticipantLevel(201)).toBe(false);
		expect(isValidParticipantLevel(12.5)).toBe(false);
		expect(clampParticipantLevel(0)).toBe(1);
		expect(clampParticipantLevel(201)).toBe(200);
		expect(clampParticipantLevel(Number.NaN)).toBe(1);
		expect(clampParticipantLevel(42.9)).toBe(42);
	});

	it('normalise la saisie du niveau entre 1 et 200', () => {
		expect(normalizeParticipantLevelInput('1')).toBe('1');
		expect(normalizeParticipantLevelInput('200')).toBe('200');
		expect(normalizeParticipantLevelInput('05')).toBe('5');
		expect(normalizeParticipantLevelInput('0005')).toBe('5');
		expect(normalizeParticipantLevelInput('0201')).toBe('200');
		expect(normalizeParticipantLevelInput('201')).toBe('200');
		expect(normalizeParticipantLevelInput('999')).toBe('200');
		expect(normalizeParticipantLevelInput('1000')).toBe('200');
		expect(normalizeParticipantLevelInput('0')).toBe('1');
		expect(normalizeParticipantLevelInput('000')).toBe('1');
		expect(normalizeParticipantLevelInput('-5')).toBe('1');
		expect(normalizeParticipantLevelInput('1.5')).toBe('1');
		expect(normalizeParticipantLevelInput('')).toBe('');
		expect(normalizeParticipantLevelInput('abc')).toBe('');
	});
});

describe('schémas publics', () => {
	it('accepte les rencontres et combats sans champ de démonstration', () => {
		const encounter = encounterSchema.parse({
			id: 'grange-du-tournesol',
			title: 'Grange du Tournesol Affamé',
			kind: 'Donjon',
			level: 20
		});
		expect(encounter.id).toBe('grange-du-tournesol');
		expect(encounterSchema.parse({ id: 'expedition-test', title: 'Expédition - Test', kind: 'Expédition', level: 200 }).kind).toBe('Expédition');
		expect(isPublicFightKind('Donjon')).toBe(true);
		expect(isPublicFightKind('Quête')).toBe(false);
		expect(isPublicFightKind('Expédition')).toBe(false);
		const fight = fightSchema.parse({
			id: 'combat-grange-tournesol',
			title: 'Grange du Tournesol Affamé',
			kind: 'Donjon',
			level: 20,
			team: ['Pandawa'],
			participants: [{ class_id: 'pandawa', name: 'Pandawa', level: 200, stuff: null }],
			turns: 8,
			duration_seconds: 240,
			video_url: 'https://exemple.test/combat.mp4',
			description: 'Combat.',
			game_version: ' 3.8.4.9 ',
			bosses: [],
			boss_details: [],
			achievements: [],
			encounter_id: 'grange-du-tournesol',
			author_id: null,
			author_name: null,
			created_at: '2025-01-15T10:00:00.000Z'
		});
		expect(fight.team).toEqual(['Pandawa']);
		expect(fight.game_version).toBe('3.8.4.9');
		const baseFight = {
			id: 'combat-sans-version',
			title: 'Sans version',
			kind: 'Donjon',
			level: 20,
			team: ['Pandawa'],
			participants: [{ class_id: 'pandawa', name: 'Pandawa', level: 200, stuff: null }],
			turns: 8,
			duration_seconds: 240,
			video_url: 'https://exemple.test/combat.mp4',
			description: 'Combat.',
			bosses: [],
			boss_details: [],
			achievements: [],
			encounter_id: 'grange-du-tournesol',
			author_id: null,
			author_name: null,
			created_at: '2025-01-15T10:00:00.000Z'
		};
		expect(fightSchema.parse({ ...baseFight, game_version: null }).game_version).toBeNull();
		expect(fightSchema.safeParse({ ...baseFight, game_version: 'abc' }).success).toBe(false);
		expect(LATEST_GAME_VERSION).toBe('3.8.4.9');
	});

	it('valide et normalise la version du jeu', () => {
		expect(gameVersionSchema.parse(' 3.8.4.9 ')).toBe('3.8.4.9');
		expect(gameVersionSchema.parse('3')).toBe('3');
		for (const invalid of ['', '   ', 'abc', '3..8', 'v3.8', '3.8.4.9.1.2', '3.8.4.9.1', 'x'.repeat(31)]) {
			expect(gameVersionSchema.safeParse(invalid).success).toBe(false);
		}
		expect(normalizeGameVersionInput(' 3.8.3.6 ')).toBe('3.8.3.6');
		expect(normalizeGameVersionInput(null)).toBe('');
		expect(initialGameVersion(undefined)).toBe(LATEST_GAME_VERSION);
		expect(initialGameVersion(null)).toBe(LATEST_GAME_VERSION);
		expect(initialGameVersion('abc')).toBe(LATEST_GAME_VERSION);
		expect(initialGameVersion(' 3.8.3.6 ')).toBe('3.8.3.6');
	});

	it('accepte les statistiques publiques sans compteurs de démonstration', () => {
		expect(publicStatsSchema.parse({ total_fights: 1, classes: [] })).toEqual({ total_fights: 1, classes: [] });
		const stats = publicStatisticsSchema.parse({
			total_fights: 1,
			classes: [],
			avg_duration_seconds: 60,
			top_dungeons: [
				{
					id: 'grange-du-tournesol',
					title: 'Grange du Tournesol Affamé',
					level: 20,
					count: 1,
					avg_duration_seconds: 60,
					bosses: [{ name: 'Tournesol Affamé', image: 'https://example.test/boss.png' }]
				}
			],
			durations_by_dungeon: [],
			durations_by_class: [],
			durations_by_achievement: [],
			durations_by_group_size: [],
			durations_by_level: []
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
