export const MOCK_PORT = 54321;
export const MOCK_URL = `http://127.0.0.1:${MOCK_PORT}`;
export let mockOrigin = MOCK_URL;
export function setMockOrigin(origin: string) {
	mockOrigin = origin;
}
// Date fixe de l'activité des publications : les captures visuelles restent stables
// quel que soit le jour ou le fuseau d'exécution.
export const ACTIVITY_END = Date.UTC(2025, 1, 15, 0, 0, 0);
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

export const ACCESS_TOKEN = 'e2e-access-token';
export const CREATED_AT = '2026-01-01T10:00:00.000Z';
export const GRANGE_AT = '2025-01-14T10:00:00.000Z';
export const KOULOSSE_AT = '2025-01-15T10:00:00.000Z';

export type MockParticipant = { position: number; class_id: string; level: number; stuff: string | null };
export type MockFight = {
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
export type MockEncounter = {
	id: string;
	title: string;
	kind: string;
	level: number;
	bosses: { id: string; name: string; image: string | null }[];
	achievements: { id: string; encounter_id: string; name: string; image: string | null }[];
};

// Reconstruit au démarrage avec le port du mock courant par applyFixtureOrigin().
export const mockStorageImage = (name: string) => `${mockOrigin}/storage/v1/object/public/fight-screenshots/${name}.png`;

export const CLASSES = [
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
].map((entry) => ({ ...entry, image: mockStorageImage('class-' + entry.id) }));

export const ENCOUNTERS: MockEncounter[] = [
	{
		id: 'grange-du-tournesol',
		title: 'Grange du Tournesol Affamé',
		kind: 'Donjon',
		level: 20,
		bosses: [{ id: 'boss-tournesol', name: 'Tournesol Affamé', image: mockStorageImage('boss-tournesol') }],
		achievements: [{ id: 'succes-tournesol', encounter_id: 'grange-du-tournesol', name: 'Jardinier aguerri', image: mockStorageImage('succes-tournesol') }]
	},
	{
		id: 'caverne-du-koulosse',
		title: 'Caverne du Koulosse',
		kind: 'Donjon',
		level: 80,
		bosses: [{ id: 'boss-koulosse', name: 'Koulosse', image: mockStorageImage('boss-koulosse') }],
		achievements: [
			{ id: 'succes-koulosse', encounter_id: 'caverne-du-koulosse', name: 'Vaincre le Koulosse', image: mockStorageImage('succes-koulosse') },
			{ id: 'succes-koulosse-sans-faute', encounter_id: 'caverne-du-koulosse', name: 'Koulosse sans faute', image: mockStorageImage('succes-koulosse-sans-faute') }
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

export type MockProfile = { id: string; display_name: string; avatar_url: string | null; created_at: string; bio: string; links: { label: string; url: string }[] };
export const PROFILES: Omit<MockProfile, 'avatar_url'>[] = [
	{ id: PUBLIC_AUTHOR_ID, display_name: 'Yatomi', created_at: '2024-12-01T10:00:00.000Z', bio: 'Passionné de combats partagés.', links: [{ label: 'Site', url: 'https://exemple.test/yatomi' }] },
	{ id: PUBLIC_SOLO_AUTHOR_ID, display_name: 'Soliste E2E', created_at: '2024-12-02T10:00:00.000Z', bio: '', links: [] }
];

export const PUBLIC_FIGHTS: MockFight[] = [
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
		participants: [{ position: 1, class_id: 'cra', level: 180, stuff: null }],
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
		participants: [{ position: 1, class_id: 'iop', level: 195, stuff: null }],
		achievement_ids: []
	}
];

export type MockScreenshot = { id: string; fight_id: string; storage_path: string; kind: 'fin_combat' | 'autre'; caption: string; position: number; created_at: string };
export type MockTimestamp = {
	id: string;
	fight_id: string;
	author_id: string | null;
	title: string;
	label: string;
	seconds: number;
	status: 'pending' | 'approved';
	approved_at: string | null;
	approved_by: string | null;
	created_at: string;
};
export type MockFavorite = { user_id: string; fight_id: string; created_at: string };
export type MockReport = {
	id: string;
	fight_id: string | null;
	target_type?: string;
	target_id?: string;
	target_label?: string;
	reporter_id: string;
	reason: string;
	reasons: string[];
	message: string;
	status: string;
	created_at: string;
	resolved_at: string | null;
	resolved_by?: string | null;
};
export type MockRemovalRequest = {
	id: string;
	requester_name: string;
	requester_email: string;
	target_type: string;
	target_url: string;
	target_label: string;
	message: string;
	status: 'open' | 'resolved' | 'dismissed';
	created_at: string;
	handled_at: string | null;
	handled_by: string | null;
	handling_note: string;
};
export type MockSanction = {
	id: string;
	user_id: string;
	kind: 'warning' | 'suspension';
	reason: string;
	issued_by: string | null;
	issued_at: string;
	expires_at: string | null;
	lifted_at: string | null;
	lifted_by: string | null;
	lift_reason: string;
};
export type MockBan = { user_id: string; reason: string; banned_by: string | null; created_at: string; expires_at: string | null };
export type MockFollow = { follower_id: string; author_id: string; created_at: string };
export type MockNotification = { id: string; user_id: string; author_id: string | null; fight_id: string; type: 'new_fight' | 'fight_updated'; changes: string[]; created_at: string; read_at: string | null };
export type MockGuideEntry = { id: string; target_type: 'dungeon' | 'class' | 'achievement'; target_id: string; kind: 'tip' | 'resource'; title: string; body: string; url: string | null; author_id: string; created_at: string };
export type MockSavedFilter = { id: string; user_id: string; name: string; query: string; summary: string; created_at: string };
export type MockSupportEntry = { id: string; kind: 'link' | 'ad'; title: string; description: string; url: string | null; image_url: string | null; embed_url: string | null; adsense_client: string | null; adsense_slot: string | null; active: boolean; sort_order: number; created_at: string; updated_at: string };
export type MockAudit = { id: number; admin_id: string | null; action: string; table_name: string; row_id: string | null; details: unknown; created_at: string };

export const PUBLIC_SCREENSHOTS: MockScreenshot[] = [
	{
		id: '33333333-3333-4333-8333-333333333331',
		fight_id: PUBLIC_FIGHT_GRANGE_ID,
		storage_path: 'public/grange/fin-combat.png',
		kind: 'fin_combat',
		caption: 'Écran de fin de combat',
		position: 0,
		created_at: GRANGE_AT
	}
];
export const PUBLIC_TIMESTAMPS: MockTimestamp[] = [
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
export const TINY_PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');

export const MOCK_AVATAR_FILES: Record<string, string> = {
	[PUBLIC_AUTHOR_ID]: 'avatar-yatomi.png',
	[PUBLIC_SOLO_AUTHOR_ID]: 'avatar-soliste.png',
	[TEST_USER.id]: 'avatar-test.png'
};
export function profileAvatar(profileId: string | null | undefined) {
	const file = profileId ? MOCK_AVATAR_FILES[profileId] : null;
	return file ? `${mockOrigin}/storage/v1/object/public/fight-screenshots/${file}` : null;
}

export const USER = {
	id: TEST_USER.id,
	aud: 'authenticated',
	role: 'authenticated',
	phone: '',
	last_sign_in_at: CREATED_AT,
	app_metadata: { provider: 'google', providers: ['google'] },
	user_metadata: {
		full_name: TEST_USER.displayName,
		name: 'testeur_e2e#0',
		preferred_username: 'testeur_e2e',
		user_name: 'testeur_e2e',
		username: 'testeur_e2e',
		global_name: TEST_USER.displayName,
		avatar_url: mockStorageImage('avatar-test')
	},
	identities: [],
	created_at: CREATED_AT,
	updated_at: CREATED_AT,
	is_anonymous: false
};

export type MockSupabase = {
	state: {
		sessionUserId?: string;
		loginUserId?: string;
		oauthError?: 'denied' | 'unavailable' | null;
		rejectWrites?: boolean;
		remainingWrites?: number;
		quota?: boolean;
		publicationCount?: number;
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
		adminAudit: MockAudit[];
		termsAcceptedVersion: string | null;
		moderatorUsers: string[];
		removals: MockRemovalRequest[];
		sanctions: MockSanction[];
		bannedUsers: MockBan[];
	};
	expireSessions: () => void;
	close: () => Promise<void>;
};

export function normalize(value: string) {
	return value
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.toLocaleLowerCase('fr');
}

export function encounterFor(id: string) {
	return ENCOUNTERS.find((entry) => entry.id === id) ?? ENCOUNTERS[0];
}

export function className(classId: string) {
	return CLASSES.find((entry) => entry.id === classId)?.name ?? classId;
}

export function profileName(profileId: string | null) {
	return PROFILES.find((profile) => profile.id === profileId)?.display_name ?? null;
}

export function publicEncounterRow(encounter: MockEncounter) {
	return {
		id: encounter.id,
		title: encounter.title,
		kind: encounter.kind,
		level: encounter.level,
		bosses: encounter.bosses.map((boss) => ({ name: boss.name, image: boss.image }))
	};
}

export function fightCatalogueRow(fight: MockFight, allFights: MockFight[] = PUBLIC_FIGHTS) {
	const encounter = encounterFor(fight.encounter_id);
	const badgeCount = allDungeonBadges(allFights).filter((badge) => badge.fight_id === fight.id).length;
	const participants = fight.participants.map((participant) => ({
		class_id: participant.class_id,
		name: className(participant.class_id),
		level: participant.level,
		stuff: participant.stuff,
		image: mockStorageImage('class-' + participant.class_id)
	}));
	const achievementDetails = fight.achievement_ids.map((id) => {
		const achievement = encounter.achievements.find((entry) => entry.id === id);
		return achievement ? { id: achievement.id, name: achievement.name, image: achievement.image } : { id, name: id, image: null };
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

export function ownFightRow(fight: MockFight) {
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

export function publicStats(fights: MockFight[] = PUBLIC_FIGHTS) {
	const classes = new Map<string, Set<string>>();
	for (const fight of fights) {
		for (const name of new Set(fight.participants.map((participant) => className(participant.class_id)))) {
			if (!classes.has(name)) classes.set(name, new Set());
			classes.get(name)!.add(fight.id);
		}
	}
	return {
		total_fights: fights.length,
		classes: [...classes.entries()].map(([name, ids]) => ({ name, count: ids.size })).sort((left, right) => left.name.localeCompare(right.name, 'fr'))
	};
}

export function publicStatistics(fights: MockFight[] = PUBLIC_FIGHTS) {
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
				name: achievement.name,
				image: achievement.image,
				ids: new Set<string>(),
				total: 0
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
		const range = encounter.level <= 50 ? { label: '1–50', order: 1 } : encounter.level <= 100 ? { label: '51–100', order: 2 } : encounter.level <= 150 ? { label: '101–150', order: 3 } : { label: '151–200', order: 4 };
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
		durations_by_dungeon: [...byDungeon].sort((left, right) => right.avg_duration_seconds - left.avg_duration_seconds || right.count - left.count || left.title.localeCompare(right.title, 'fr')).slice(0, 10),
		durations_by_class: [...classDurations.entries()]
			.map(([name, entry]) => ({
				name,
				count: entry.ids.size,
				avg_duration_seconds: Math.round(entry.total / entry.ids.size)
			}))
			.sort((left, right) => right.count - left.count || left.name.localeCompare(right.name, 'fr')),
		durations_by_achievement: [...achievementDurations.entries()]
			.map(([id, entry]) => ({
				id,
				name: entry.name,
				image: entry.image,
				count: entry.ids.size,
				avg_duration_seconds: Math.round(entry.total / entry.ids.size)
			}))
			.sort((left, right) => right.count - left.count || left.name.localeCompare(right.name, 'fr'))
			.slice(0, 20),
		durations_by_group_size: [...groupDurations.entries()]
			.map(([size, entry]) => ({
				size,
				count: entry.count,
				avg_duration_seconds: Math.round(entry.total / entry.count)
			}))
			.sort((left, right) => left.size - right.size),
		durations_by_level: [...levelDurations.entries()]
			.map(([range, entry]) => ({
				range,
				count: entry.count,
				avg_duration_seconds: Math.round(entry.total / entry.count)
			}))
			.sort((left, right) => (levelDurations.get(left.range)?.order ?? 0) - (levelDurations.get(right.range)?.order ?? 0))
	};
}

export type MockBadgeFight = {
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

export type MockClassBadge = {
	class_name: string;
	class_image: string | null;
	fastest: MockBadgeFight | null;
	lowest_level: MockBadgeFight | null;
	fewest_turns: MockBadgeFight | null;
};

export function dungeonBadges(fights: MockFight[], encounterId: string) {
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
	const compareSpeed = (left: MockBadgeFight, right: MockBadgeFight) => left.duration_seconds - right.duration_seconds || left.turns - right.turns || left.created_at.localeCompare(right.created_at) || left.fight_id.localeCompare(right.fight_id);
	const compareLevel = (left: MockBadgeFight, right: MockBadgeFight) => left.min_level - right.min_level || left.turns - right.turns || left.created_at.localeCompare(right.created_at) || left.fight_id.localeCompare(right.fight_id);
	const compareTurns = (left: MockBadgeFight, right: MockBadgeFight) => left.turns - right.turns || left.duration_seconds - right.duration_seconds || left.created_at.localeCompare(right.created_at) || left.fight_id.localeCompare(right.fight_id);
	const entries = fights.filter((fight) => fight.published && fight.encounter_id === encounterId && encounterFor(fight.encounter_id).kind === 'Donjon').map((fight) => ({ fight, badge: toBadge(fight) }));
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
		classes: [...classes.entries()].map(([class_id, entry]) => ({ class_id, ...entry })).sort((left, right) => left.class_name.localeCompare(right.class_name, 'fr') || left.class_id.localeCompare(right.class_id))
	};
}

export function allDungeonBadges(fights: MockFight[]) {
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

export function participantsFrom(value: unknown): MockParticipant[] {
	return (Array.isArray(value) ? value : []).map((raw, index) => {
		const participant = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
		return {
			position: index + 1,
			class_id: String(participant.class_id ?? ''),
			level: Number(participant.level),
			stuff: typeof participant.stuff === 'string' && participant.stuff ? participant.stuff : null
		};
	});
}

export function achievementIdsFrom(value: unknown): string[] {
	return (Array.isArray(value) ? value : []).map(String);
}

export function sessionPayload(access: string) {
	return {
		access_token: access,
		token_type: 'bearer',
		expires_in: 3600,
		expires_at: Math.floor(Date.now() / 1000) + 3600,
		refresh_token: 'e2e-refresh-token',
		user: USER
	};
}

export function applyFixtureOrigin() {
	for (const entry of CLASSES) entry.image = mockStorageImage('class-' + entry.id);
	for (const encounter of ENCOUNTERS) {
		for (const boss of encounter.bosses) boss.image = boss.image ? mockStorageImage(boss.id) : null;
		for (const achievement of encounter.achievements) achievement.image = achievement.image ? mockStorageImage(achievement.id) : null;
	}
	USER.user_metadata.avatar_url = mockStorageImage('avatar-test');
}
