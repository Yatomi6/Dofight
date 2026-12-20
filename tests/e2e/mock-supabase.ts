import { randomUUID } from 'node:crypto';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';

export const MOCK_PORT = 54321;
export const MOCK_URL = `http://127.0.0.1:${MOCK_PORT}`;
export const TEST_USER = {
	id: '11111111-1111-4111-8111-111111111111',
	displayName: 'Testeur E2E'
};
export const TEST_FIGHT_ID = 'e2e-combat-tournesol';
export const PUBLIC_AUTHOR_ID = '22222222-2222-4222-8222-222222222222';
export const PUBLIC_SOLO_AUTHOR_ID = '22222222-2222-4222-8222-222222222223';
export const PUBLIC_FIGHT_GRANGE_ID = 'combat-grange-tournesol';
export const PUBLIC_FIGHT_KOULOSSE_ID = 'combat-caverne-koulosse';
export const PUBLIC_FIGHT_GRANGE_SOLO_CRA_ID = 'combat-grange-solo-cra';
export const PUBLIC_FIGHT_GRANGE_SOLO_IOP_ID = 'combat-grange-solo-iop';

const ACCESS_TOKEN = 'e2e-access-token';
const CREATED_AT = '2026-01-01T10:00:00.000Z';
const GRANGE_AT = '2025-01-14T10:00:00.000Z';
const KOULOSSE_AT = '2025-01-15T10:00:00.000Z';

type MockParticipant = { position: number; class_id: string; level: number; stuff: string | null };
type MockFight = {
	id: string;
	encounter_id: string;
	author_id: string;
	turns: number;
	duration_seconds: number;
	video_url: string;
	description: string;
	game_version: string;
	published: boolean;
	created_at: string;
	participants: MockParticipant[];
	achievement_ids: string[];
};
type MockEncounter = {
	id: string;
	title: string;
	kind: string;
	level: number;
	bosses: { id: string; name: string; image: string | null }[];
	achievements: { id: string; encounter_id: string; name: string; image: string | null }[];
};

const CLASSES = [
	{ id: 'bellaphone', name: 'Bellaphone', image: null },
	{ id: 'cra', name: 'Crâ', image: null },
	{ id: 'ecaflip', name: 'Ecaflip', image: null },
	{ id: 'eliotrope', name: 'Eliotrope', image: null },
	{ id: 'eniripsa', name: 'Eniripsa', image: null },
	{ id: 'enutrof', name: 'Enutrof', image: null },
	{ id: 'feca', name: 'Féca', image: null },
	{ id: 'forgelance', name: 'Forgelance', image: null },
	{ id: 'huppermage', name: 'Huppermage', image: null },
	{ id: 'iop', name: 'Iop', image: null },
	{ id: 'osamodas', name: 'Osamodas', image: null },
	{ id: 'ouginak', name: 'Ouginak', image: null },
	{ id: 'pandawa', name: 'Pandawa', image: null },
	{ id: 'roublard', name: 'Roublard', image: null },
	{ id: 'sacrieur', name: 'Sacrieur', image: null },
	{ id: 'sadida', name: 'Sadida', image: null },
	{ id: 'sram', name: 'Sram', image: null },
	{ id: 'steamer', name: 'Steamer', image: null },
	{ id: 'xelor', name: 'Xélor', image: null },
	{ id: 'zobal', name: 'Zobal', image: null }
];

const ENCOUNTERS: MockEncounter[] = [
	{
		id: 'grange-du-tournesol',
		title: 'Grange du Tournesol Affamé',
		kind: 'Donjon',
		level: 20,
		bosses: [{ id: 'boss-tournesol', name: 'Tournesol Affamé', image: null }],
		achievements: [{ id: 'succes-tournesol', encounter_id: 'grange-du-tournesol', name: 'Jardinier aguerri', image: null }]
	},
	{
		id: 'caverne-du-koulosse',
		title: 'Caverne du Koulosse',
		kind: 'Donjon',
		level: 80,
		bosses: [{ id: 'boss-koulosse', name: 'Koulosse', image: null }],
		achievements: [
			{ id: 'succes-koulosse', encounter_id: 'caverne-du-koulosse', name: 'Vaincre le Koulosse', image: null },
			{ id: 'succes-koulosse-sans-faute', encounter_id: 'caverne-du-koulosse', name: 'Koulosse sans faute', image: null }
		]
	},
	{
		id: 'expedition-test',
		title: 'Expédition - Grange du Tournesol Affamé',
		kind: 'Expédition',
		level: 200,
		bosses: [{ id: 'boss-expedition', name: 'Boss Expédition', image: null }],
		achievements: []
	}
];

type MockProfile = { id: string; display_name: string; avatar_url: string | null; created_at: string; bio: string; links: { label: string; url: string }[] };
const PROFILES: Omit<MockProfile, 'avatar_url'>[] = [
	{ id: PUBLIC_AUTHOR_ID, display_name: 'Yatomi', created_at: '2024-12-01T10:00:00.000Z', bio: 'Passionné de combats partagés.', links: [{ label: 'Site', url: 'https://exemple.test/yatomi' }] },
	{ id: PUBLIC_SOLO_AUTHOR_ID, display_name: 'Soliste E2E', created_at: '2024-12-02T10:00:00.000Z', bio: '', links: [] }
];

const PUBLIC_FIGHTS: MockFight[] = [
	{
		id: PUBLIC_FIGHT_GRANGE_ID,
		encounter_id: 'grange-du-tournesol',
		author_id: PUBLIC_AUTHOR_ID,
		turns: 8,
		duration_seconds: 240,
		video_url: 'https://exemple.test/combat-grange.mp4',
		description: 'Combat **rapide** contre le Tournesol Affamé.\n\n# Phase 1\n\n## Détails\n\n- Boss à [1:30](1:30)\n- Astuce : 0:45',
		game_version: '3.8.4.9',
		published: true,
		created_at: GRANGE_AT,
		participants: [
			{ position: 1, class_id: 'pandawa', level: 200, stuff: null },
			{ position: 2, class_id: 'cra', level: 200, stuff: null },
			{ position: 3, class_id: 'eniripsa', level: 200, stuff: null },
			{ position: 4, class_id: 'iop', level: 200, stuff: null }
		],
		achievement_ids: ['succes-tournesol']
	},
	{
		id: PUBLIC_FIGHT_KOULOSSE_ID,
		encounter_id: 'caverne-du-koulosse',
		author_id: PUBLIC_AUTHOR_ID,
		turns: 12,
		duration_seconds: 360,
		video_url: 'https://exemple.test/combat-koulosse.mp4',
		description: 'Combat contre le Koulosse.',
		game_version: '3.8.3.6',
		published: true,
		created_at: KOULOSSE_AT,
		participants: [
			{ position: 1, class_id: 'feca', level: 200, stuff: null },
			{ position: 2, class_id: 'sacrieur', level: 200, stuff: null },
			{ position: 3, class_id: 'cra', level: 200, stuff: null }
		],
		achievement_ids: ['succes-koulosse', 'succes-koulosse-sans-faute']
	},
	{
		id: PUBLIC_FIGHT_GRANGE_SOLO_CRA_ID,
		encounter_id: 'grange-du-tournesol',
		author_id: PUBLIC_SOLO_AUTHOR_ID,
		turns: 14,
		duration_seconds: 420,
		video_url: 'https://exemple.test/combat-grange-solo-cra.mp4',
		description: 'Combat solo de test avec un Crâ.',
		game_version: '3.8.4.9',
		published: true,
		created_at: '2025-01-16T10:00:00.000Z',
		participants: [
			{ position: 1, class_id: 'cra', level: 180, stuff: null }
		],
		achievement_ids: []
	},
	{
		id: PUBLIC_FIGHT_GRANGE_SOLO_IOP_ID,
		encounter_id: 'grange-du-tournesol',
		author_id: PUBLIC_SOLO_AUTHOR_ID,
		turns: 9,
		duration_seconds: 390,
		video_url: 'https://exemple.test/combat-grange-solo-iop.mp4',
		description: 'Combat solo de test avec un Iop.',
		game_version: '3.8.4.9',
		published: true,
		created_at: '2025-01-17T10:00:00.000Z',
		participants: [
			{ position: 1, class_id: 'iop', level: 195, stuff: null }
		],
		achievement_ids: []
	}
];

type MockScreenshot = { id: string; fight_id: string; storage_path: string; kind: 'fin_combat' | 'autre'; caption: string; position: number; created_at: string };
type MockTimestamp = {
	id: string; fight_id: string; author_id: string | null; title: string; label: string; seconds: number;
	status: 'pending' | 'approved'; approved_at: string | null; approved_by: string | null; created_at: string;
};
type MockFavorite = { user_id: string; fight_id: string; created_at: string };
type MockReport = { id: string; fight_id: string; reporter_id: string; reason: string; reasons: string[]; message: string; status: string; created_at: string; resolved_at: string | null };
type MockFollow = { follower_id: string; author_id: string; created_at: string };
type MockNotification = { id: string; user_id: string; author_id: string | null; fight_id: string; type: 'new_fight' | 'fight_updated'; changes: string[]; created_at: string; read_at: string | null };
type MockGuideEntry = { id: string; target_type: 'dungeon' | 'class' | 'achievement'; target_id: string; kind: 'tip' | 'resource'; title: string; body: string; url: string | null; author_id: string; created_at: string };
type MockSavedFilter = { id: string; user_id: string; name: string; query: string; summary: string; created_at: string };
type MockSupportEntry = { id: string; kind: 'link' | 'ad'; title: string; description: string; url: string | null; image_url: string | null; embed_url: string | null; adsense_client: string | null; adsense_slot: string | null; active: boolean; sort_order: number; created_at: string; updated_at: string };

const PUBLIC_SCREENSHOTS: MockScreenshot[] = [{
	id: '33333333-3333-4333-8333-333333333331',
	fight_id: PUBLIC_FIGHT_GRANGE_ID,
	storage_path: 'public/grange/fin-combat.png',
	kind: 'fin_combat',
	caption: 'Écran de fin de combat',
	position: 0,
	created_at: GRANGE_AT
}];
const PUBLIC_TIMESTAMPS: MockTimestamp[] = [
	{
		id: '33333333-3333-4333-8333-333333333332',
		fight_id: PUBLIC_FIGHT_GRANGE_ID,
		author_id: PUBLIC_AUTHOR_ID,
		title: 'Tours de jeu',
		label: 'Tour 1',
		seconds: 45,
		status: 'approved',
		approved_at: GRANGE_AT,
		approved_by: PUBLIC_AUTHOR_ID,
		created_at: GRANGE_AT
	},
	{
		id: '33333333-3333-4333-8333-333333333333',
		fight_id: PUBLIC_FIGHT_GRANGE_ID,
		author_id: PUBLIC_AUTHOR_ID,
		title: 'Tours de jeu',
		label: 'Tour 2',
		seconds: 95,
		status: 'approved',
		approved_at: GRANGE_AT,
		approved_by: PUBLIC_AUTHOR_ID,
		created_at: GRANGE_AT
	},
	{
		id: '33333333-3333-4333-8333-333333333334',
		fight_id: PUBLIC_FIGHT_GRANGE_ID,
		author_id: PUBLIC_AUTHOR_ID,
		title: 'Phase du boss',
		label: 'Boss',
		seconds: 150,
		status: 'approved',
		approved_at: GRANGE_AT,
		approved_by: PUBLIC_AUTHOR_ID,
		created_at: GRANGE_AT
	}
];
const TINY_PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');

const MOCK_AVATAR_FILES: Record<string, string> = {
	[PUBLIC_AUTHOR_ID]: 'avatar-yatomi.png',
	[PUBLIC_SOLO_AUTHOR_ID]: 'avatar-soliste.png',
	[TEST_USER.id]: 'avatar-test.png'
};
let mockOrigin = MOCK_URL;

function profileAvatar(profileId: string | null | undefined) {
	const file = profileId ? MOCK_AVATAR_FILES[profileId] : null;
	return file ? `${mockOrigin}/storage/v1/object/public/fight-screenshots/${file}` : null;
}

const USER = {
	id: TEST_USER.id,
	aud: 'authenticated',
	role: 'authenticated',
	phone: '',
	last_sign_in_at: CREATED_AT,
	app_metadata: { provider: 'discord', providers: ['discord'] },
	user_metadata: {
		full_name: TEST_USER.displayName,
		name: 'testeur_e2e#0',
		preferred_username: 'testeur_e2e',
		user_name: 'testeur_e2e',
		username: 'testeur_e2e',
		global_name: TEST_USER.displayName,
		avatar_url: `${MOCK_URL}/storage/v1/object/public/fight-screenshots/avatar-test.png`
	},
	identities: [],
	created_at: CREATED_AT,
	updated_at: CREATED_AT,
	is_anonymous: false
};

export type MockSupabase = {
	state: {
		fight: MockFight | null;
		admin: boolean;
		screenshots: MockScreenshot[];
		favorites: MockFavorite[];
		timestamps: MockTimestamp[];
		reports: MockReport[];
		follows: MockFollow[];
		notifications: MockNotification[];
		guideEntries: MockGuideEntry[];
		savedFilters: MockSavedFilter[];
		supportEntries: MockSupportEntry[];
	};
	close: () => Promise<void>;
};

function normalize(value: string) {
	return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('fr');
}

function encounterFor(id: string) {
	return ENCOUNTERS.find((entry) => entry.id === id) ?? ENCOUNTERS[0];
}

function className(classId: string) {
	return CLASSES.find((entry) => entry.id === classId)?.name ?? classId;
}

function profileName(profileId: string | null) {
	return PROFILES.find((profile) => profile.id === profileId)?.display_name ?? null;
}

function publicEncounterRow(encounter: MockEncounter) {
	return {
		id: encounter.id,
		title: encounter.title,
		kind: encounter.kind,
		level: encounter.level,
		bosses: encounter.bosses.map((boss) => ({ name: boss.name, image: boss.image }))
	};
}

function fightCatalogueRow(fight: MockFight, allFights: MockFight[] = PUBLIC_FIGHTS) {
	const encounter = encounterFor(fight.encounter_id);
	const badgeCount = allDungeonBadges(allFights).filter((badge) => badge.fight_id === fight.id).length;
	const participants = fight.participants.map((participant) => ({
		class_id: participant.class_id,
		name: className(participant.class_id),
		level: participant.level,
		stuff: participant.stuff,
		image: null
	}));
	const achievementDetails = fight.achievement_ids.map((id) => {
		const achievement = encounter.achievements.find((entry) => entry.id === id);
		return achievement
			? { id: achievement.id, name: achievement.name, image: achievement.image }
			: { id, name: id, image: null };
	});
	return {
		id: fight.id,
		encounter_id: fight.encounter_id,
		title: encounter.title,
		kind: encounter.kind,
		level: encounter.level,
		team: [...new Set(participants.map((participant) => participant.name))],
		participants,
		turns: fight.turns,
		duration_seconds: fight.duration_seconds,
		video_url: fight.video_url,
		description: fight.description,
		game_version: fight.game_version,
		bosses: encounter.bosses.map((boss) => boss.name),
		boss_details: encounter.bosses.map((boss) => ({ name: boss.name, image: boss.image })),
		achievements: achievementDetails.map((achievement) => achievement.name),
		achievement_details: achievementDetails,
		author_id: fight.author_id,
		author_name: profileName(fight.author_id),
		author_avatar_url: profileAvatar(fight.author_id),
		created_at: fight.created_at,
		group_size: fight.participants.length,
		min_level: fight.participants.length ? Math.min(...fight.participants.map((participant) => participant.level)) : 0,
		max_level: fight.participants.length ? Math.max(...fight.participants.map((participant) => participant.level)) : 0,
		search_text: normalize(`${encounter.title} ${encounter.bosses.map((boss) => boss.name).join(' ')}`),
		author_search: normalize(profileName(fight.author_id) ?? ''),
		badge_count: badgeCount
	};
}

function ownFightRow(fight: MockFight) {
	const encounter = encounterFor(fight.encounter_id);
	return {
		id: fight.id,
		encounter_id: fight.encounter_id,
		author_id: fight.author_id,
		turns: fight.turns,
		duration_seconds: fight.duration_seconds,
		video_url: fight.video_url,
		description: fight.description,
		game_version: fight.game_version,
		published: fight.published,
		created_at: fight.created_at,
		encounters: {
			title: encounter.title,
			kind: encounter.kind,
			level: encounter.level,
			bosses: encounter.bosses.map((boss) => ({ name: boss.name, image: boss.image }))
		}
	};
}

function publicStats(fights: MockFight[] = PUBLIC_FIGHTS) {
	const classes = new Map<string, Set<string>>();
	for (const fight of fights) {
		for (const name of new Set(fight.participants.map((participant) => className(participant.class_id)))) {
			if (!classes.has(name)) classes.set(name, new Set());
			classes.get(name)!.add(fight.id);
		}
	}
	return {
		total_fights: fights.length,
		classes: [...classes.entries()]
			.map(([name, ids]) => ({ name, count: ids.size }))
			.sort((left, right) => left.name.localeCompare(right.name, 'fr'))
	};
}

function publicStatistics(fights: MockFight[] = PUBLIC_FIGHTS) {
	const stats = publicStats(fights);
	const classDurations = new Map<string, { ids: Set<string>; total: number }>();
	const dungeonDurations = new Map<string, { count: number; total: number }>();
	const achievementDurations = new Map<string, { name: string; image: string | null; ids: Set<string>; total: number }>();
	const groupDurations = new Map<number, { count: number; total: number }>();
	const levelDurations = new Map<string, { order: number; count: number; total: number }>();
	let totalDuration = 0;

	for (const fight of fights) {
		const encounter = encounterFor(fight.encounter_id);
		totalDuration += fight.duration_seconds;
		for (const name of new Set(fight.participants.map((participant) => className(participant.class_id)))) {
			const entry = classDurations.get(name) ?? { ids: new Set<string>(), total: 0 };
			entry.ids.add(fight.id);
			entry.total += fight.duration_seconds;
			classDurations.set(name, entry);
		}
		const dungeon = dungeonDurations.get(encounter.id) ?? { count: 0, total: 0 };
		dungeon.count += 1;
		dungeon.total += fight.duration_seconds;
		dungeonDurations.set(encounter.id, dungeon);
		for (const achievementId of fight.achievement_ids) {
			const achievement = encounter.achievements.find((entry) => entry.id === achievementId);
			if (!achievement) continue;
			const entry = achievementDurations.get(achievement.id) ?? {
				name: achievement.name, image: achievement.image, ids: new Set<string>(), total: 0
			};
			entry.ids.add(fight.id);
			entry.total += fight.duration_seconds;
			achievementDurations.set(achievement.id, entry);
		}
		const groupSize = fight.participants.length;
		const group = groupDurations.get(groupSize) ?? { count: 0, total: 0 };
		group.count += 1;
		group.total += fight.duration_seconds;
		groupDurations.set(groupSize, group);
		const range = encounter.level <= 50
			? { label: '1–50', order: 1 }
			: encounter.level <= 100
				? { label: '51–100', order: 2 }
				: encounter.level <= 150
					? { label: '101–150', order: 3 }
					: { label: '151–200', order: 4 };
		const level = levelDurations.get(range.label) ?? { order: range.order, count: 0, total: 0 };
		level.count += 1;
		level.total += fight.duration_seconds;
		levelDurations.set(range.label, level);
	}

	const byDungeon = [...dungeonDurations.entries()].map(([id, entry]) => {
		const encounter = encounterFor(id);
		return {
			id: encounter.id,
			title: encounter.title,
			level: encounter.level,
			count: entry.count,
			avg_duration_seconds: Math.round(entry.total / entry.count),
			bosses: encounter.bosses.map((boss) => ({ name: boss.name, image: boss.image }))
		};
	});

	return {
		...stats,
		avg_duration_seconds: fights.length ? Math.round(totalDuration / fights.length) : 0,
		top_dungeons: [...byDungeon].sort((left, right) => right.count - left.count || left.title.localeCompare(right.title, 'fr')).slice(0, 10),
		durations_by_dungeon: [...byDungeon].sort((left, right) =>
			right.avg_duration_seconds - left.avg_duration_seconds || right.count - left.count || left.title.localeCompare(right.title, 'fr')
		).slice(0, 10),
		durations_by_class: [...classDurations.entries()].map(([name, entry]) => ({
			name,
			count: entry.ids.size,
			avg_duration_seconds: Math.round(entry.total / entry.ids.size)
		})).sort((left, right) => right.count - left.count || left.name.localeCompare(right.name, 'fr')),
		durations_by_achievement: [...achievementDurations.entries()].map(([id, entry]) => ({
			id,
			name: entry.name,
			image: entry.image,
			count: entry.ids.size,
			avg_duration_seconds: Math.round(entry.total / entry.ids.size)
		})).sort((left, right) => right.count - left.count || left.name.localeCompare(right.name, 'fr')).slice(0, 20),
		durations_by_group_size: [...groupDurations.entries()].map(([size, entry]) => ({
			size,
			count: entry.count,
			avg_duration_seconds: Math.round(entry.total / entry.count)
		})).sort((left, right) => left.size - right.size),
		durations_by_level: [...levelDurations.entries()].map(([range, entry]) => ({
			range,
			count: entry.count,
			avg_duration_seconds: Math.round(entry.total / entry.count)
		})).sort((left, right) =>
			(levelDurations.get(left.range)?.order ?? 0) - (levelDurations.get(right.range)?.order ?? 0)
		)
	};
}

type MockBadgeFight = {
	fight_id: string;
	duration_seconds: number;
	turns: number;
	group_size: number;
	min_level: number;
	max_level: number;
	team: string[];
	created_at: string;
	author_id: string | null;
	author_name: string | null;
	author_avatar_url: string | null;
	game_version: string | null;
};

type MockClassBadge = {
	class_name: string;
	class_image: string | null;
	fastest: MockBadgeFight | null;
	lowest_level: MockBadgeFight | null;
	fewest_turns: MockBadgeFight | null;
};

function dungeonBadges(fights: MockFight[], encounterId: string) {
	const encounter = ENCOUNTERS.find((entry) => entry.id === encounterId && entry.kind === 'Donjon');
	const empty = { general: { fastest: null, fastest_solo: null, lowest_level_solo: null, fewest_turns_solo: null, fewest_turns_group: null }, classes: [] as (MockClassBadge & { class_id: string })[] };
	if (!encounter) return empty;
	const toBadge = (fight: MockFight): MockBadgeFight => {
		const levels = fight.participants.map((participant) => participant.level);
		return {
			fight_id: fight.id,
			duration_seconds: fight.duration_seconds,
			turns: fight.turns,
			group_size: fight.participants.length,
			min_level: levels.length ? Math.min(...levels) : 0,
			max_level: levels.length ? Math.max(...levels) : 0,
			team: fight.participants.map((participant) => className(participant.class_id)),
			created_at: fight.created_at,
			author_id: fight.author_id,
			author_name: profileName(fight.author_id),
			author_avatar_url: profileAvatar(fight.author_id),
			game_version: fight.game_version
		};
	};
	const compareSpeed = (left: MockBadgeFight, right: MockBadgeFight) =>
		left.duration_seconds - right.duration_seconds
		|| left.turns - right.turns
		|| left.created_at.localeCompare(right.created_at)
		|| left.fight_id.localeCompare(right.fight_id);
	const compareLevel = (left: MockBadgeFight, right: MockBadgeFight) =>
		left.min_level - right.min_level
		|| left.turns - right.turns
		|| left.created_at.localeCompare(right.created_at)
		|| left.fight_id.localeCompare(right.fight_id);
	const compareTurns = (left: MockBadgeFight, right: MockBadgeFight) =>
		left.turns - right.turns
		|| left.duration_seconds - right.duration_seconds
		|| left.created_at.localeCompare(right.created_at)
		|| left.fight_id.localeCompare(right.fight_id);
	const entries = fights.filter((fight) => fight.published && fight.encounter_id === encounterId && encounterFor(fight.encounter_id).kind === 'Donjon')
		.map((fight) => ({ fight, badge: toBadge(fight) }));
	const allBadges = entries.map((entry) => entry.badge);
	const fastest = [...allBadges].sort(compareSpeed)[0] ?? null;
	const solos = allBadges.filter((badge) => badge.group_size === 1);
	const groups = allBadges.filter((badge) => badge.group_size > 1);
	const fastestSolo = [...solos].sort(compareSpeed)[0] ?? null;
	const lowestSolo = [...solos].sort(compareLevel)[0] ?? null;
	const fewestTurnsSolo = [...solos].sort(compareTurns)[0] ?? null;
	const fewestTurnsGroup = [...groups].sort(compareTurns)[0] ?? null;
	const classes = new Map<string, MockClassBadge>();
	for (const { fight, badge } of entries) {
		if (badge.group_size !== 1) continue;
		const seen = new Set<string>();
		for (const participant of fight.participants) {
			if (seen.has(participant.class_id)) continue;
			seen.add(participant.class_id);
			const cls = CLASSES.find((entry) => entry.id === participant.class_id);
			if (!cls) continue;
			const current = classes.get(cls.id) ?? { class_name: cls.name, class_image: cls.image, fastest: null, lowest_level: null, fewest_turns: null };
			if (!current.fastest || compareSpeed(badge, current.fastest) < 0) current.fastest = badge;
			if (!current.lowest_level || compareLevel(badge, current.lowest_level) < 0) current.lowest_level = badge;
			if (!current.fewest_turns || compareTurns(badge, current.fewest_turns) < 0) current.fewest_turns = badge;
			classes.set(cls.id, current);
		}
	}
	return {
		general: { fastest, fastest_solo: fastestSolo, lowest_level_solo: lowestSolo, fewest_turns_solo: fewestTurnsSolo, fewest_turns_group: fewestTurnsGroup },
		classes: [...classes.entries()]
			.map(([class_id, entry]) => ({ class_id, ...entry }))
			.sort((left, right) => left.class_name.localeCompare(right.class_name, 'fr') || left.class_id.localeCompare(right.class_id))
	};
}

function allDungeonBadges(fights: MockFight[]) {
	const records: (MockBadgeFight & { encounter_id: string; encounter_title: string; badge_type: string; class_id: string | null; class_name: string | null; class_image: string | null })[] = [];
	for (const encounter of ENCOUNTERS.filter((entry) => entry.kind === 'Donjon')) {
		const badges = dungeonBadges(fights, encounter.id);
		const add = (badgeType: string, fight: MockBadgeFight | null, cls?: { id: string; name: string; image: string | null }) => {
			if (!fight) return;
			records.push({
				...fight,
				encounter_id: encounter.id,
				encounter_title: encounter.title,
				badge_type: badgeType,
				class_id: cls?.id ?? null,
				class_name: cls?.name ?? null,
				class_image: cls?.image ?? null
			});
		};
		add('fastest', badges.general.fastest);
		add('fastest_solo', badges.general.fastest_solo);
		add('lowest_level_solo', badges.general.lowest_level_solo);
		add('fewest_turns_solo', badges.general.fewest_turns_solo);
		add('fewest_turns_group', badges.general.fewest_turns_group);
		for (const entry of badges.classes) {
			const cls = { id: entry.class_id, name: entry.class_name, image: entry.class_image };
			add('class_fastest', entry.fastest, cls);
			add('class_lowest_level', entry.lowest_level, cls);
			add('class_fewest_turns', entry.fewest_turns, cls);
		}
	}
	return records;
}

function parseInList(raw: string) {
	const match = raw.match(/^in\.\((.*)\)$/);
	if (!match) return [];
	return match[1].split(',').map((value) => value.trim().replace(/^"|"$/g, ''));
}

function parseContainsList(raw: string) {
	if (!raw.startsWith('cs.')) return [];
	let text = raw.slice(3);
	if (text.startsWith('{') && text.endsWith('}')) text = text.slice(1, -1);
	if (!text) return [];
	return (text.match(/"[^"]*"|[^,]+/g) ?? []).map((value) => value.trim().replace(/^"|"$/g, ''));
}

function patternToRegex(pattern: string) {
	const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.');
	return new RegExp(`^${escaped}$`, 'i');
}

function filterRows(rows: Record<string, unknown>[], params: URLSearchParams) {
	let filtered = rows;
	for (const [key, raw] of params.entries()) {
		if (['select', 'order', 'offset', 'limit', 'columns', 'on_conflict'].includes(key)) continue;
		if (raw.startsWith('eq.')) {
			const value = raw.slice(3);
			filtered = filtered.filter((row) => String(row[key] ?? '') === value);
		} else if (raw.startsWith('ilike.')) {
			const regex = patternToRegex(raw.slice(6));
			filtered = filtered.filter((row) => regex.test(String(row[key] ?? '')));
		} else if (raw.startsWith('in.(')) {
			const values = parseInList(raw);
			filtered = filtered.filter((row) => values.includes(String(row[key] ?? '')));
		} else if (raw.startsWith('cs.')) {
			const rawValue = raw.slice(3);
			let jsonValue: unknown = null;
			if (rawValue.startsWith('[') || rawValue.startsWith('{')) {
				try { jsonValue = JSON.parse(rawValue); } catch { jsonValue = null; }
			}
			if (jsonValue !== null) {
				const wanted = Array.isArray(jsonValue) ? jsonValue : [jsonValue];
				filtered = filtered.filter((row) => {
					const list = Array.isArray(row[key]) ? row[key] as unknown[] : [];
					return wanted.every((item) => list.some((entry) => {
						if (item && typeof item === 'object' && entry && typeof entry === 'object') {
							return Object.entries(item as Record<string, unknown>).every(([field, expected]) => (entry as Record<string, unknown>)[field] === expected);
						}
						return entry === item;
					}));
				});
			} else {
				const values = parseContainsList(raw);
				filtered = filtered.filter((row) => {
					const list = Array.isArray(row[key]) ? row[key] as string[] : [];
					return values.every((value) => list.includes(value));
				});
			}
		} else if (raw.startsWith('gte.')) {
			const value = Number(raw.slice(4));
			filtered = filtered.filter((row) => Number(row[key]) >= value);
		} else if (raw.startsWith('lte.')) {
			const value = Number(raw.slice(4));
			filtered = filtered.filter((row) => Number(row[key]) <= value);
		} else if (raw === 'is.null') {
			filtered = filtered.filter((row) => row[key] === null || row[key] === undefined);
		}
	}
	return filtered;
}

function compareValues(left: unknown, right: unknown, column: string) {
	if (typeof left === 'number' && typeof right === 'number') return left - right;
	const leftText = String(left ?? '');
	const rightText = String(right ?? '');
	if (column === 'name' || column === 'title') return leftText.localeCompare(rightText, 'fr');
	return leftText < rightText ? -1 : leftText > rightText ? 1 : 0;
}

function sortRows(rows: Record<string, unknown>[], params: URLSearchParams) {
	const orders = params.getAll('order').flatMap((value) => value.split(',')).map((part) => {
		const [column, ...options] = part.split('.');
		return { column: column ?? '', descending: options.includes('desc') };
	}).filter((entry) => entry.column);
	if (!orders.length) return rows;
	return [...rows].sort((left, right) => {
		for (const order of orders) {
			const difference = compareValues(left[order.column], right[order.column], order.column);
			if (difference) return order.descending ? -difference : difference;
		}
		return 0;
	});
}

function sliceRows(rows: Record<string, unknown>[], params: URLSearchParams) {
	const offset = Math.max(0, Number(params.get('offset') ?? 0) || 0);
	const limitRaw = params.get('limit');
	const limit = limitRaw === null ? rows.length : Math.max(0, Number(limitRaw) || 0);
	return { rows: rows.slice(offset, offset + limit), offset, total: rows.length };
}

async function readJson(request: IncomingMessage): Promise<Record<string, unknown>> {
	const chunks: Buffer[] = [];
	for await (const chunk of request) chunks.push(Buffer.from(chunk));
	const raw = Buffer.concat(chunks).toString('utf8');
	if (!raw) return {};
	try {
		const parsed = JSON.parse(raw);
		return parsed && typeof parsed === 'object' ? parsed : {};
	} catch {
		return {};
	}
}

function send(response: ServerResponse, status: number, payload?: unknown) {
	if (status === 204 || payload === undefined) {
		response.writeHead(status);
		response.end();
		return;
	}
	const body = JSON.stringify(payload);
	response.writeHead(status, {
		'content-type': 'application/json; charset=utf-8',
		'content-length': Buffer.byteLength(body)
	});
	response.end(body);
}

function sendRows(response: ServerResponse, request: IncomingMessage, rows: Record<string, unknown>[], total: number, offset = 0) {
	const prefer = new Headers(request.headers).get('prefer') ?? '';
	if (prefer.includes('count=exact')) {
		const range = rows.length
			? `${offset}-${offset + rows.length - 1}/${total}`
			: `*/${total}`;
		response.setHeader('content-range', range);
	}
	send(response, 200, rows);
}

async function readTableRows(request: IncomingMessage, response: ServerResponse, rows: Record<string, unknown>[], params: URLSearchParams) {
	const filtered = filterRows(rows, params);
	const sorted = sortRows(filtered, params);
	const { rows: pageRows, offset, total } = sliceRows(sorted, params);
	sendRows(response, request, pageRows, total, offset);
}

function participantsFrom(value: unknown): MockParticipant[] {
	return (Array.isArray(value) ? value : []).map((raw, index) => {
		const participant = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
		return {
			position: index + 1,
			class_id: String(participant.class_id ?? ''),
			level: Number(participant.level),
			stuff: typeof participant.stuff === 'string' && participant.stuff ? participant.stuff : null
		};
	});
}

function achievementIdsFrom(value: unknown): string[] {
	return (Array.isArray(value) ? value : []).map(String);
}

function sessionPayload() {
	return {
		access_token: ACCESS_TOKEN,
		token_type: 'bearer',
		expires_in: 3600,
		expires_at: Math.floor(Date.now() / 1000) + 3600,
		refresh_token: 'e2e-refresh-token',
		user: USER
	};
}

export async function startMockSupabase(port = MOCK_PORT, options: { extraPublicFights?: number } = {}): Promise<MockSupabase> {
	mockOrigin = `http://127.0.0.1:${port}`;
	const publicFights: MockFight[] = [...PUBLIC_FIGHTS];
	for (let index = 1; index <= (options.extraPublicFights ?? 0); index += 1) {
		publicFights.push({
			id: `combat-extra-${index}`,
			encounter_id: index % 2 ? 'grange-du-tournesol' : 'caverne-du-koulosse',
			author_id: PUBLIC_AUTHOR_ID,
			turns: 8 + index,
			duration_seconds: 240 + index * 10,
			video_url: `https://exemple.test/combat-extra-${index}.mp4`,
			description: `Combat supplémentaire ${index}.`,
			game_version: '3.8.4.9',
			published: true,
			created_at: new Date(Date.UTC(2024, 11, 1, 0, index)).toISOString(),
			participants: [{ position: 1, class_id: 'cra', level: 200, stuff: null }],
			achievement_ids: []
		});
	}
	const profiles: MockProfile[] = PROFILES.map((profile) => ({ ...profile, avatar_url: profileAvatar(profile.id), links: profile.links.map((link) => ({ ...link })) }));
	const state: MockSupabase['state'] = {
		fight: null,
		admin: false,
		screenshots: [...PUBLIC_SCREENSHOTS],
		favorites: [],
		timestamps: [...PUBLIC_TIMESTAMPS],
		reports: [],
		follows: [],
		guideEntries: [
			{
				id: '55555555-5555-4555-8555-555555555551', target_type: 'dungeon', target_id: 'grange-du-tournesol', kind: 'tip',
				title: 'Astuce boss', body: 'Garde ton soin pour la phase finale du Tournesol.', url: null, author_id: PUBLIC_AUTHOR_ID, created_at: GRANGE_AT
			},
			{
				id: '55555555-5555-4555-8555-555555555552', target_type: 'dungeon', target_id: 'grange-du-tournesol', kind: 'resource',
				title: 'Guide vidéo Grange', body: 'Stratégie complète en vidéo.', url: 'https://exemple.test/guide-grange', author_id: PUBLIC_AUTHOR_ID, created_at: GRANGE_AT
			},
			{
				id: '55555555-5555-4555-8555-555555555553', target_type: 'class', target_id: 'cra', kind: 'tip',
				title: 'Positionnement du Crâ', body: 'Reste à distance et cible les ennemis les plus faibles.', url: null, author_id: PUBLIC_AUTHOR_ID, created_at: GRANGE_AT
			},
			{
				id: '55555555-5555-4555-8555-555555555554', target_type: 'achievement', target_id: 'succes-koulosse', kind: 'resource',
				title: 'Guide du succès Koulosse', body: 'Astuces pour réussir sans faute.', url: 'https://exemple.test/guide-koulosse', author_id: PUBLIC_AUTHOR_ID, created_at: KOULOSSE_AT
			}
		],
		notifications: [
			{
				id: '44444444-4444-4444-8444-444444444441', user_id: TEST_USER.id, author_id: PUBLIC_AUTHOR_ID,
				fight_id: PUBLIC_FIGHT_GRANGE_ID, type: 'fight_updated', changes: ['turns', 'video'],
				created_at: GRANGE_AT, read_at: null
			},
			{
				id: '44444444-4444-4444-8444-444444444442', user_id: TEST_USER.id, author_id: PUBLIC_AUTHOR_ID,
				fight_id: PUBLIC_FIGHT_KOULOSSE_ID, type: 'new_fight', changes: [],
									created_at: KOULOSSE_AT, read_at: null
				}
			],
			savedFilters: [],
			supportEntries: [
				{
					id: '66666666-6666-4666-8666-666666666660', kind: 'link', title: 'Ko-fi',
					description: 'Offre-moi un café ou soutiens Dofight sur Ko-fi.', url: 'https://ko-fi.com/dofight',
					image_url: null, embed_url: null, adsense_client: null, adsense_slot: null, active: true, sort_order: -10, created_at: GRANGE_AT, updated_at: GRANGE_AT
				},
				{
					id: '66666666-6666-4666-8666-666666666661', kind: 'link', title: 'Cagnotte de test',
					description: 'Aide à financer l’hébergement de Dofight.', url: 'https://exemple.test/cagnotte',
					image_url: null, embed_url: null, adsense_client: null, adsense_slot: null, active: true, sort_order: 0, created_at: GRANGE_AT, updated_at: GRANGE_AT
				},
				{
					id: '66666666-6666-4666-8666-666666666662', kind: 'ad', title: 'Publicité partenaire',
					description: 'Emplacement publicitaire simulé.', url: null,
					image_url: null, embed_url: 'https://pub.exemple.test/emplacement', adsense_client: null, adsense_slot: null, active: true, sort_order: 0, created_at: GRANGE_AT, updated_at: GRANGE_AT
				},
				{
					id: '66666666-6666-4666-8666-666666666663', kind: 'ad', title: 'Annonce AdSense de test',
					description: '', url: null, image_url: null, embed_url: null,
					adsense_client: 'ca-pub-1234567890123456', adsense_slot: '1234567890', active: true, sort_order: 1, created_at: GRANGE_AT, updated_at: GRANGE_AT
				}
			]
		};

	const server = createServer(async (request, response) => {
		const method = request.method ?? 'GET';
		const url = new URL(request.url ?? '/', `http://127.0.0.1:${port}`);
		const path = url.pathname;

		if (path === '/health' && method === 'GET') {
			send(response, 200, { ok: true });
			return;
		}

		if (path === '/auth/v1/authorize' && method === 'GET') {
			const provider = url.searchParams.get('provider');
			const redirectTo = url.searchParams.get('redirect_to');
			const codeChallenge = url.searchParams.get('code_challenge');
			const codeChallengeMethod = url.searchParams.get('code_challenge_method');
			if (provider !== 'discord' || !redirectTo || !codeChallenge || codeChallengeMethod !== 's256') {
				send(response, 400, { error: 'invalid_request', error_description: 'Flux OAuth Discord PKCE requis.' });
				return;
			}
			let target: URL;
			try {
				target = new URL(redirectTo);
			} catch {
				send(response, 400, { error: 'invalid_request', error_description: 'URL de redirection invalide.' });
				return;
			}
			target.searchParams.set('code', 'e2e-discord-code');
			response.writeHead(302, { location: target.toString() });
			response.end();
			return;
		}
		if (path === '/auth/v1/token' && method === 'POST') {
			const body = await readJson(request);
			const grantType = url.searchParams.get('grant_type');
			if (grantType === 'pkce') {
				if (body.auth_code !== 'e2e-discord-code' || typeof body.code_verifier !== 'string' || body.code_verifier.length < 20) {
					send(response, 400, { code: 400, error_code: 'invalid_grant', msg: 'Invalid PKCE code exchange' });
					return;
				}
				send(response, 200, sessionPayload());
				return;
			}
			if (grantType === 'refresh_token') {
				send(response, 200, sessionPayload());
				return;
			}
			send(response, 400, { code: 400, error_code: 'unsupported_grant_type', msg: 'Unsupported grant type' });
			return;
		}
		if (path === '/auth/v1/user' && method === 'GET') {
			if (request.headers.authorization === `Bearer ${ACCESS_TOKEN}`) {
				send(response, 200, USER);
				return;
			}
			send(response, 401, { code: 401, error_code: 'bad_jwt', msg: 'Invalid JWT' });
			return;
		}
		if (path === '/auth/v1/logout' && method === 'POST') {
			send(response, 204);
			return;
		}

		if (path.startsWith('/storage/v1/object/public/fight-screenshots/') && method === 'GET') {
			response.writeHead(200, { 'content-type': 'image/png', 'content-length': TINY_PNG.length, 'cache-control': 'public, max-age=60' });
			response.end(TINY_PNG);
			return;
		}
		if (path.startsWith('/storage/v1/object/fight-screenshots/') && (method === 'POST' || method === 'PUT')) {
			for await (const _chunk of request) { /* corps ignoré */ }
			const key = decodeURIComponent(path.slice('/storage/v1/object/fight-screenshots/'.length));
			send(response, 200, { Key: 'fight-screenshots/' + key, Id: randomUUID() });
			return;
		}
		if (path === '/storage/v1/object/fight-screenshots' && method === 'DELETE') {
			await readJson(request);
			send(response, 200, []);
			return;
		}

		if (path.startsWith('/rest/v1/rpc/') && method === 'POST') {
			const fn = path.slice('/rest/v1/rpc/'.length);
			const body = await readJson(request);
			if (fn === 'search_dungeons') {
				const needle = normalize(String(body.p_query ?? '').trim());
				const matches = ENCOUNTERS.filter((encounter) => encounter.kind === 'Donjon' && (!needle
					|| normalize(`${encounter.title} ${encounter.bosses.map((boss) => boss.name).join(' ')}`).includes(needle))
				).sort((left, right) => left.title.localeCompare(right.title, 'fr') || left.id.localeCompare(right.id));
				const limit = Math.max(1, Math.min(Number(body.p_limit ?? 20) || 20, 50));
				const offset = Math.max(0, Number(body.p_offset ?? 0) || 0);
				send(response, 200, matches.slice(offset, offset + limit).map((encounter) => ({
					...publicEncounterRow(encounter),
					total_count: matches.length
				})));
				return;
			}
			if (fn === 'count_dungeons') {
				const needle = normalize(String(body.p_query ?? '').trim());
				const count = ENCOUNTERS.filter((encounter) => encounter.kind === 'Donjon' && (!needle
					|| normalize(`${encounter.title} ${encounter.bosses.map((boss) => boss.name).join(' ')}`).includes(needle))
				).length;
				send(response, 200, count);
				return;
			}
			if (fn === 'get_public_stats') {
				send(response, 200, publicStats(publicFights));
				return;
			}
			if (fn === 'get_library_game_versions') {
				const allFights = [...publicFights, ...(state.fight?.published ? [state.fight] : [])];
				const compareVersions = (left: string, right: string) => {
					const leftParts = left.split('.').map(Number);
					const rightParts = right.split('.').map(Number);
					const length = Math.max(leftParts.length, rightParts.length);
					for (let index = 0; index < length; index += 1) {
						const diff = (rightParts[index] ?? 0) - (leftParts[index] ?? 0);
						if (diff) return diff;
					}
					return right.localeCompare(left);
				};
				const versions = [...new Set(allFights.filter((entry) => entry.published && entry.game_version).map((entry) => entry.game_version))].sort(compareVersions);
				send(response, 200, versions);
				return;
			}
			if (fn === 'get_public_statistics') {
				send(response, 200, publicStatistics(publicFights));
				return;
			}
			if (fn === 'get_dungeon_badges') {
				const encounterId = String(body.p_encounter_id ?? '');
				const allFights = [...publicFights, ...(state.fight?.published ? [state.fight] : [])];
				send(response, 200, dungeonBadges(allFights, encounterId));
				return;
			}
			if (fn === 'get_all_dungeon_badges') {
				const allFights = [...publicFights, ...(state.fight?.published ? [state.fight] : [])];
				send(response, 200, allDungeonBadges(allFights));
				return;
			}
			if (fn === 'get_publication_activity') {
				const rawRange = String(body.p_range ?? '30d');
				const range = ['24h', '30d', '365d'].includes(rawRange) ? rawRange : '30d';
				const size = range === '24h' ? 24 : range === '30d' ? 30 : 365;
				const stepMs = range === '24h' ? 3_600_000 : 86_400_000;
				const now = new Date();
				const end = range === '24h'
					? Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), now.getUTCHours())
					: Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
				const points = Array.from({ length: size }, (_, index) => ({
					bucket_start: new Date(end - (size - 1 - index) * stepMs).toISOString(),
					count: 0
				}));
				const totalPublished = publicFights.filter((entry) => entry.published).length + (state.fight?.published ? 1 : 0);
				points[Math.floor(size * 0.2)].count = 1;
				points[Math.floor(size * 0.55)].count = 2;
				points[size - 1].count = totalPublished;
				send(response, 200, points);
				return;
			}
			if (fn === 'get_contributor_leaderboard') {
				const period = String(body.p_period ?? 'week');
				const days = period === 'week' ? 7 : period === 'month' ? 30 : period === 'year' ? 365 : null;
				const since = days === null ? -Infinity : Date.now() - days * 86400000;
				const allFights = [...publicFights, ...(state.fight?.published ? [state.fight] : [])];
				const grouped = new Map<string, { fight_count: number; dungeonIds: Set<string>; achievementIds: Set<string>; favorite_count: number; total_duration_seconds: number }>();
				for (const entry of allFights) {
					if (new Date(entry.created_at).getTime() < since) continue;
					const current = grouped.get(entry.author_id) ?? { fight_count: 0, dungeonIds: new Set<string>(), achievementIds: new Set<string>(), favorite_count: 0, total_duration_seconds: 0 };
					current.fight_count += 1;
					current.dungeonIds.add(entry.encounter_id);
					for (const achievementId of entry.achievement_ids) current.achievementIds.add(achievementId);
					current.favorite_count += state.favorites.filter((favorite) => favorite.fight_id === entry.id).length;
					current.total_duration_seconds += entry.duration_seconds;
					grouped.set(entry.author_id, current);
				}
				const rows = [...grouped.entries()].map(([authorId, entry]) => ({
					author_id: authorId,
					display_name: profileName(authorId) ?? TEST_USER.displayName,
					author_avatar_url: profileAvatar(authorId),
					fight_count: entry.fight_count,
					dungeon_count: entry.dungeonIds.size,
					achievement_count: entry.achievementIds.size,
					favorite_count: entry.favorite_count,
					total_duration_seconds: entry.total_duration_seconds
				})).sort((left, right) => right.fight_count - left.fight_count || right.favorite_count - left.favorite_count || right.achievement_count - left.achievement_count || right.total_duration_seconds - left.total_duration_seconds || left.display_name.localeCompare(right.display_name, 'fr'));
				send(response, 200, rows.map((row, index) => ({ rank_position: index + 1, ...row })));
				return;
			}
			if (fn === 'list_public_achievements' || fn === 'count_public_achievements') {
				const needle = normalize(String(body.p_query ?? '').trim());
				const all = ENCOUNTERS.flatMap((encounter) => encounter.achievements.map((achievement) => ({
					id: achievement.id, encounter_id: achievement.encounter_id, name: achievement.name, image: achievement.image, encounter_title: encounter.title
				}))).filter((achievement) => !needle || normalize(`${achievement.name} ${achievement.encounter_title}`).includes(needle))
					.sort((left, right) => left.encounter_title.localeCompare(right.encounter_title, 'fr') || left.name.localeCompare(right.name, 'fr') || left.id.localeCompare(right.id));
				if (fn === 'count_public_achievements') {
					send(response, 200, all.length);
					return;
				}
				const limit = Math.max(1, Math.min(Number(body.p_limit ?? 60) || 60, 100));
				const offset = Math.max(0, Number(body.p_offset ?? 0) || 0);
				send(response, 200, all.slice(offset, offset + limit).map((achievement) => ({ ...achievement, total_count: all.length })));
				return;
			}
			if (fn === 'find_duplicate_video') {
				send(response, 200, []);
				return;
			}
			if (fn === 'create_fight') {
				state.fight = {
					id: TEST_FIGHT_ID,
					encounter_id: String(body.p_encounter_id ?? ''),
					author_id: TEST_USER.id,
					turns: Number(body.p_turns),
					duration_seconds: Number(body.p_duration_seconds),
					video_url: String(body.p_video_url ?? ''),
					description: String(body.p_description ?? ''),
					game_version: String(body.p_game_version ?? '').trim(),
					published: true,
					created_at: CREATED_AT,
					participants: participantsFrom(body.p_participants),
					achievement_ids: achievementIdsFrom(body.p_achievement_ids)
				};
				send(response, 200, TEST_FIGHT_ID);
				return;
			}
			if (fn === 'update_fight') {
				if (!state.fight || state.fight.id !== String(body.p_fight_id ?? '')) {
					send(response, 404, { code: 'P0002', message: 'NOT_FOUND' });
					return;
				}
				state.fight = {
					...state.fight,
					encounter_id: String(body.p_encounter_id ?? ''),
					turns: Number(body.p_turns),
					duration_seconds: Number(body.p_duration_seconds),
					video_url: String(body.p_video_url ?? ''),
					description: String(body.p_description ?? ''),
					game_version: String(body.p_game_version ?? state.fight.game_version).trim(),
					participants: participantsFrom(body.p_participants),
					achievement_ids: achievementIdsFrom(body.p_achievement_ids)
				};
				send(response, 200, null);
				return;
			}
			if (fn === 'notify_fight_screenshots') {
				const fightId = String(body.p_fight_id ?? '');
				if (state.fight && state.fight.id === fightId && state.fight.published) {
					const now = new Date().toISOString();
					for (const follow of state.follows.filter((entry) => entry.author_id === state.fight?.author_id)) {
						state.notifications.unshift({
							id: crypto.randomUUID(), user_id: follow.follower_id, author_id: state.fight.author_id,
							fight_id: fightId, type: 'fight_updated', changes: ['screenshots'], created_at: now, read_at: null
						});
					}
				}
				send(response, 200, null);
				return;
			}
			if (fn === 'get_fight_favorite_count') {
				const fightId = String(body.p_fight_id ?? '');
				const published = publicFights.some((entry) => entry.id === fightId && entry.published)
					|| Boolean(state.fight && state.fight.id === fightId && state.fight.published);
				send(response, 200, published ? state.favorites.filter((favorite) => favorite.fight_id === fightId).length : 0);
				return;
			}
			if (fn === 'get_author_follower_count') {
				const authorId = String(body.p_author_id ?? '');
				send(response, 200, state.follows.filter((follow) => follow.author_id === authorId).length);
				return;
			}
			if (fn === 'admin_list_users') {
				send(response, 200, state.admin ? [{
					id: TEST_USER.id,
					display_name: TEST_USER.displayName,
					avatar_url: profileAvatar(TEST_USER.id),
					created_at: CREATED_AT,
					publications: state.fight ? 1 : 0,
					banned: false,
					ban_reason: null,
					admin: true
				}] : []);
				return;
			}
			send(response, 404, { message: `RPC inconnue dans le mock : ${fn}` });
			return;
		}

		if (path.startsWith('/rest/v1/') && method === 'GET') {
			const table = path.slice('/rest/v1/'.length);
			const params = url.searchParams;
			const fight = state.fight;
			if (table === 'profiles') {
				await readTableRows(request, response, profiles, params);
				return;
			}
			if (table === 'author_follows') {
				await readTableRows(request, response, state.follows, params);
				return;
			}
			if (table === 'user_notifications') {
				await readTableRows(request, response, state.notifications, params);
				return;
			}
			if (table === 'guide_entries') {
				await readTableRows(request, response, state.guideEntries, params);
				return;
			}
			if (table === 'saved_filters') {
				await readTableRows(request, response, state.savedFilters, params);
				return;
			}
			if (table === 'support_entries') {
				await readTableRows(request, response, state.supportEntries, params);
				return;
			}
			if (table === 'classes') {
				await readTableRows(request, response, CLASSES, params);
				return;
			}
			if (table === 'encounters') {
				await readTableRows(request, response, ENCOUNTERS.map(publicEncounterRow), params);
				return;
			}
			if (table === 'achievements') {
				await readTableRows(request, response, ENCOUNTERS.flatMap((encounter) => encounter.achievements), params);
				return;
			}
			if (table === 'bosses') {
				await readTableRows(request, response, ENCOUNTERS.flatMap((encounter) =>
					encounter.bosses.map((boss) => ({ id: boss.id, encounter_id: encounter.id, name: boss.name, image: boss.image }))
				), params);
				return;
			}
			if (table === 'admin_users') {
				send(response, 200, state.admin ? [{ id: TEST_USER.id }] : []);
				return;
			}
			if (table === 'banned_users' || table === 'admin_audit_log') {
				send(response, 200, []);
				return;
			}
			if (table === 'fight_reports') {
				const rows = state.reports.map((report) => {
					const reported = [...publicFights, ...(fight ? [fight] : [])].find((entry) => entry.id === report.fight_id);
					const encounter = reported ? encounterFor(reported.encounter_id) : null;
					return { ...report, fights: reported ? { published: reported.published, encounters: encounter ? { title: encounter.title } : null } : null };
				});
				await readTableRows(request, response, rows, params);
				return;
			}
			if (table === 'fight_favorites') {
				await readTableRows(request, response, state.favorites, params);
				return;
			}
			if (table === 'fight_timestamps') {
				await readTableRows(request, response, state.timestamps, params);
				return;
			}
			if (table === 'fight_screenshots') {
				await readTableRows(request, response, state.screenshots, params);
				return;
			}
			if (table === 'fights') {
				const rows = [...publicFights, ...(fight ? [fight] : [])].map(ownFightRow);
				await readTableRows(request, response, rows, params);
				return;
			}
			if (table === 'fight_participants') {
				const rows = fight ? fight.participants.map((participant) => ({ ...participant, fight_id: fight.id })) : [];
				await readTableRows(request, response, rows, params);
				return;
			}
			if (table === 'fight_achievements') {
				const rows = fight
					? fight.achievement_ids.map((achievementId) => ({ fight_id: fight.id, achievement_id: achievementId }))
					: [];
				await readTableRows(request, response, rows, params);
				return;
			}
			if (table === 'fight_catalogue') {
				const allFights = [...publicFights, ...(fight ? [fight] : [])];
				const fights = allFights.map((entry) => fightCatalogueRow(entry, allFights));
				await readTableRows(request, response, fights, params);
				return;
			}
			send(response, 404, { message: `Table inconnue dans le mock : ${table}` });
			return;
		}

		if (path.startsWith('/rest/v1/') && (method === 'POST' || method === 'PATCH' || method === 'DELETE')) {
			const table = path.slice('/rest/v1/'.length);
			const params = url.searchParams;
			const matches = (row: Record<string, unknown>) => {
				for (const [key, raw] of params.entries()) {
					if (['select', 'order', 'offset', 'limit', 'columns', 'on_conflict'].includes(key)) continue;
					if (raw.startsWith('eq.') && String(row[key] ?? '') !== raw.slice(3)) return false;
					if (raw.startsWith('in.(') && !parseInList(raw).includes(String(row[key] ?? ''))) return false;
					if (raw === 'is.null' && row[key] !== null && row[key] !== undefined) return false;
				}
				return true;
			};
			if (method === 'PATCH') {
				const body = await readJson(request);
				if (table === 'profiles') {
					const matching = profiles.filter((profile) => matches(profile as unknown as Record<string, unknown>));
					if (body.display_name !== undefined) {
						const displayName = String(body.display_name);
						const duplicate = profiles.some((profile) => !matching.includes(profile)
							&& profile.display_name.trim().toLowerCase() === displayName.trim().toLowerCase());
						if (duplicate) {
							send(response, 409, { code: '23505', message: 'duplicate key value violates unique constraint "profiles_display_name_unique"' });
							return;
						}
					}
					const updated: MockProfile[] = [];
					for (const profile of matching) {
						const next: MockProfile = {
							...profile,
							display_name: body.display_name !== undefined ? String(body.display_name) : profile.display_name,
							bio: body.bio !== undefined ? String(body.bio) : profile.bio,
							links: Array.isArray(body.links)
								? body.links.map((link) => ({ label: String((link as { label?: unknown }).label ?? ''), url: String((link as { url?: unknown }).url ?? '') }))
								: profile.links
						};
						profiles[profiles.indexOf(profile)] = next;
						updated.push(next);
					}
					if (params.has('select')) send(response, 200, updated);
					else send(response, 204);
					return;
				}
				if (table === 'support_entries') {
					const updated: MockSupportEntry[] = [];
					state.supportEntries = state.supportEntries.map((entry) => {
						if (!matches(entry as unknown as Record<string, unknown>)) return entry;
						const next = { ...entry, ...body, updated_at: new Date().toISOString() } as MockSupportEntry;
						updated.push(next);
						return next;
					});
					if (params.has('select')) send(response, 200, updated);
					else send(response, 204);
					return;
				}
				if (table === 'fight_timestamps') {
					const updated: MockTimestamp[] = [];
					state.timestamps = state.timestamps.map((marker) => {
						if (!matches(marker as unknown as Record<string, unknown>)) return marker;
						const next = { ...marker, ...body } as MockTimestamp;
						updated.push(next);
						return next;
					});
					if (params.has('select')) send(response, 200, updated);
					else send(response, 204);
					return;
				}
				if (table === 'fight_screenshots') {
					const updated: MockScreenshot[] = [];
					state.screenshots = state.screenshots.map((shot) => {
						if (!matches(shot as unknown as Record<string, unknown>)) return shot;
						const next = { ...shot, ...body } as MockScreenshot;
						updated.push(next);
						return next;
					});
					if (params.has('select')) send(response, 200, updated);
					else send(response, 204);
					return;
				}
				if (table === 'user_notifications') {
					state.notifications = state.notifications.map((notification) => matches(notification as unknown as Record<string, unknown>)
						? { ...notification, read_at: body.read_at ? String(body.read_at) : notification.read_at }
						: notification);
				}
				send(response, 204);
				return;
			}
			if (method === 'POST') {
				const body = await readJson(request);
				const input = Array.isArray(body) ? body as Record<string, unknown>[] : [body];
				const now = new Date().toISOString();
				if (table === 'profiles') {
					const item = input[0] ?? {};
					const id = String(item.id ?? '');
					const existing = profiles.some((profile) => profile.id === id);
					const mergeDuplicates = (new Headers(request.headers).get('prefer') ?? '').toLowerCase().includes('resolution=merge-duplicates');
					if (existing && mergeDuplicates) {
						send(response, 403, { code: '42501', message: 'permission denied for table profiles' });
						return;
					}
					const displayName = String(item.display_name ?? '');
					const duplicate = profiles.some((profile) => profile.id !== id
						&& profile.display_name.trim().toLowerCase() === displayName.trim().toLowerCase());
					if (existing || duplicate) {
						send(response, 409, { code: '23505', message: 'duplicate key value violates unique constraint "profiles_display_name_unique"' });
						return;
					}
					const row: MockProfile = {
						id,
						display_name: displayName,
						avatar_url: profileAvatar(id),
						created_at: String(item.created_at ?? now),
						bio: String(item.bio ?? ''),
						links: Array.isArray(item.links) ? item.links.map((link) => ({ label: String((link as { label?: unknown }).label ?? ''), url: String((link as { url?: unknown }).url ?? '') })) : []
					};
					profiles.push(row);
					send(response, 201, [row]);
					return;
				}
				if (table === 'author_follows') {
					const item = input[0] ?? {};
					const followerId = String(item.follower_id ?? '');
					const authorId = String(item.author_id ?? '');
					if (followerId === authorId) {
						send(response, 400, { code: '23514', message: 'author_follows_not_self' });
						return;
					}
					if (!profiles.some((profile) => profile.id === authorId)) {
						send(response, 409, { code: '23503', message: 'foreign key violation' });
						return;
					}
					if (state.follows.some((follow) => follow.follower_id === followerId && follow.author_id === authorId)) {
						send(response, 409, { code: '23505', message: 'duplicate key value violates unique constraint' });
						return;
					}
					const row: MockFollow = { follower_id: followerId, author_id: authorId, created_at: now };
					state.follows.push(row);
					send(response, 201, [row]);
					return;
				}
				if (table === 'guide_entries') {
					const item = input[0] ?? {};
					const row: MockGuideEntry = {
						id: randomUUID(),
						target_type: (item.target_type === 'class' || item.target_type === 'achievement' ? item.target_type : 'dungeon'),
						target_id: String(item.target_id ?? ''),
						kind: item.kind === 'resource' ? 'resource' : 'tip',
						title: String(item.title ?? ''),
						body: String(item.body ?? ''),
						url: item.url ? String(item.url) : null,
						author_id: String(item.author_id ?? TEST_USER.id),
						created_at: now
					};
					state.guideEntries.unshift(row);
					send(response, 201, [row]);
					return;
				}
				if (table === 'support_entries') {
					const item = input[0] ?? {};
					const kind = item.kind === 'ad' ? 'ad' : 'link';
					const title = String(item.title ?? '').trim();
					const description = String(item.description ?? '').trim();
					const url = item.url ? String(item.url).trim() : null;
					const imageUrl = item.image_url ? String(item.image_url).trim() : null;
					const embedUrl = item.embed_url ? String(item.embed_url).trim() : null;
					const adsenseClient = item.adsense_client ? String(item.adsense_client).trim() : null;
					const adsenseSlot = item.adsense_slot ? String(item.adsense_slot).trim() : null;
					const httpsUrl = /^https:\/\/[^\s]+$/i;
					const validUrl = (value: string | null, max: number) => value === null || (httpsUrl.test(value) && value.length <= max);
					const adsenseOk = (adsenseClient === null && adsenseSlot === null)
						|| (Boolean(adsenseClient && /^ca-pub-[0-9]{16}$/.test(adsenseClient)) && Boolean(adsenseSlot && /^[0-9]{6,20}$/.test(adsenseSlot)));
					const shapeOk = kind === 'link'
						? Boolean(url) && imageUrl === null && embedUrl === null && adsenseClient === null && adsenseSlot === null
						: (Boolean(embedUrl) && url === null && imageUrl === null && adsenseClient === null && adsenseSlot === null)
							|| (embedUrl === null && Boolean(url) && Boolean(imageUrl) && adsenseClient === null && adsenseSlot === null)
							|| (embedUrl === null && url === null && imageUrl === null && Boolean(adsenseClient) && Boolean(adsenseSlot));
					if (!title || title.length > 120 || description.length > 500 || !shapeOk || !adsenseOk || !validUrl(url, 500) || !validUrl(imageUrl, 500) || !validUrl(embedUrl, 1000)) {
						send(response, 400, { code: '23514', message: 'support_entries_invalid' });
						return;
					}
					if (state.supportEntries.length >= 100) {
						send(response, 400, { code: 'P0001', message: 'SUPPORT_LIMIT_REACHED' });
						return;
					}
					const sortOrder = Number(item.sort_order ?? 0);
					if (!Number.isInteger(sortOrder) || sortOrder < -1000 || sortOrder > 1000) {
						send(response, 400, { code: '23514', message: 'support_entries_sort_order_check' });
						return;
					}
					const row: MockSupportEntry = {
						id: randomUUID(), kind, title, description, url, image_url: imageUrl, embed_url: embedUrl,
						adsense_client: adsenseClient, adsense_slot: adsenseSlot,
						active: Boolean(item.active), sort_order: sortOrder, created_at: now, updated_at: now
					};
					state.supportEntries.push(row);
					send(response, 201, [row]);
					return;
				}
				if (table === 'saved_filters') {
					const item = input[0] ?? {};
					const userId = String(item.user_id ?? '');
					const name = String(item.name ?? '').trim();
					const query = String(item.query ?? '').trim();
					const summary = String(item.summary ?? '').trim();
					if (!name || name.length > 60) {
						send(response, 400, { code: '23514', message: 'INVALID_NAME' });
						return;
					}
					if (!query || query.length > 2000) {
						send(response, 400, { code: '23514', message: 'EMPTY_FILTER' });
						return;
					}
					if (summary.length > 500) {
						send(response, 400, { code: '23514', message: 'INVALID_FILTER' });
						return;
					}
					if (state.savedFilters.some((filter) => filter.user_id === userId && normalize(filter.name) === normalize(name))) {
						send(response, 409, { code: '23505', message: 'duplicate key value violates unique constraint "saved_filters_user_name_unique"' });
						return;
					}
					if (state.savedFilters.filter((filter) => filter.user_id === userId).length >= 30) {
						send(response, 400, { code: 'P0001', message: 'LIMIT_REACHED' });
						return;
					}
					const row: MockSavedFilter = { id: randomUUID(), user_id: userId, name, query, summary, created_at: now };
					state.savedFilters.push(row);
					send(response, 201, [row]);
					return;
				}
				if (table === 'fight_favorites') {
					const item = input[0] ?? {};
					const userId = String(item.user_id ?? '');
					const fightId = String(item.fight_id ?? '');
					if (state.favorites.some((favorite) => favorite.user_id === userId && favorite.fight_id === fightId)) {
						send(response, 409, { code: '23505', message: 'duplicate key value violates unique constraint' });
						return;
					}
					const row: MockFavorite = { user_id: userId, fight_id: fightId, created_at: now };
					state.favorites.push(row);
					send(response, 201, [row]);
					return;
				}
				if (table === 'fight_timestamps') {
					const item = input[0] ?? {};
					const row: MockTimestamp = {
						id: randomUUID(), fight_id: String(item.fight_id ?? ''), author_id: item.author_id ? String(item.author_id) : null,
						title: String(item.title ?? 'Repères'), label: String(item.label ?? ''), seconds: Number(item.seconds ?? 0),
						status: item.status === 'approved' ? 'approved' : 'pending',
						approved_at: item.approved_at ? String(item.approved_at) : null,
						approved_by: item.approved_by ? String(item.approved_by) : null,
						created_at: now
					};
					state.timestamps.push(row);
					send(response, 201, [row]);
					return;
				}
				if (table === 'fight_screenshots') {
					const item = input[0] ?? {};
					const row: MockScreenshot = {
						id: randomUUID(), fight_id: String(item.fight_id ?? ''), storage_path: String(item.storage_path ?? ''),
						kind: item.kind === 'autre' ? 'autre' : 'fin_combat', caption: String(item.caption ?? ''),
						position: Number(item.position ?? 0), created_at: now
					};
					state.screenshots.push(row);
					send(response, 201, [row]);
					return;
				}
				if (table === 'fight_reports') {
					const item = input[0] ?? {};
					const row: MockReport = {
						id: randomUUID(), fight_id: String(item.fight_id ?? ''), reporter_id: String(item.reporter_id ?? ''),
						reason: String(item.reason ?? 'autre'),
						reasons: Array.isArray(item.reasons) ? item.reasons.map(String) : [String(item.reason ?? 'autre')],
						message: String(item.message ?? ''), status: 'open', created_at: now, resolved_at: null
					};
					state.reports.push(row);
					send(response, 201, [row]);
					return;
				}
				send(response, 404, { message: `Insertion inconnue dans le mock : ${table}` });
				return;
			}
			if (table === 'author_follows') {
				state.follows = state.follows.filter((follow) => !matches(follow as unknown as Record<string, unknown>));
				send(response, 204);
				return;
			}
			if (table === 'guide_entries') {
				state.guideEntries = state.guideEntries.filter((entry) => !matches(entry as unknown as Record<string, unknown>));
				send(response, 204);
				return;
			}
			if (table === 'saved_filters') {
				state.savedFilters = state.savedFilters.filter((filter) => !matches(filter as unknown as Record<string, unknown>));
				send(response, 204);
				return;
			}
			if (table === 'support_entries') {
				state.supportEntries = state.supportEntries.filter((entry) => !matches(entry as unknown as Record<string, unknown>));
				send(response, 204);
				return;
			}
			if (table === 'fight_favorites') {
				state.favorites = state.favorites.filter((favorite) => !matches(favorite as unknown as Record<string, unknown>));
				send(response, 204);
				return;
			}
			if (table === 'fight_timestamps') {
				state.timestamps = state.timestamps.filter((marker) => !matches(marker as unknown as Record<string, unknown>));
				send(response, 204);
				return;
			}
			if (table === 'fight_screenshots') {
				state.screenshots = state.screenshots.filter((shot) => !matches(shot as unknown as Record<string, unknown>));
				send(response, 204);
				return;
			}
			send(response, 204);
			return;
		}

		send(response, 404, { message: `Requête inattendue dans le mock : ${method} ${path}` });
	});

	await new Promise<void>((resolve, reject) => {
		server.once('error', reject);
		server.listen(port, '127.0.0.1', () => resolve());
	});

	return {
		state,
		close: () => new Promise<void>((resolve, reject) => {
			server.close((error) => error ? reject(error) : resolve());
		})
	};
}
