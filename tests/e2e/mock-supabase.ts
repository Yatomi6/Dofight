import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';

export const MOCK_PORT = 54321;
export const MOCK_URL = `http://127.0.0.1:${MOCK_PORT}`;
export const TEST_USER = {
	id: '11111111-1111-4111-8111-111111111111',
	email: 'testeur@example.test',
	password: 'motdepasse123',
	displayName: 'Testeur E2E'
};
export const TEST_FIGHT_ID = 'e2e-combat-tournesol';
export const PUBLIC_AUTHOR_ID = '22222222-2222-4222-8222-222222222222';
export const PUBLIC_FIGHT_GRANGE_ID = 'combat-grange-tournesol';
export const PUBLIC_FIGHT_KOULOSSE_ID = 'combat-caverne-koulosse';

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
	{ id: 'cra', name: 'Crâ', image: null },
	{ id: 'eniripsa', name: 'Eniripsa', image: null },
	{ id: 'feca', name: 'Féca', image: null },
	{ id: 'iop', name: 'Iop', image: null },
	{ id: 'pandawa', name: 'Pandawa', image: null },
	{ id: 'sacrieur', name: 'Sacrieur', image: null }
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
		achievements: [{ id: 'succes-koulosse', encounter_id: 'caverne-du-koulosse', name: 'Vaincre le Koulosse', image: null }]
	}
];

const PROFILES = [
	{ id: PUBLIC_AUTHOR_ID, display_name: 'Yatomi', created_at: '2024-12-01T10:00:00.000Z' },
	{ id: TEST_USER.id, display_name: TEST_USER.displayName, created_at: CREATED_AT }
];

const PUBLIC_FIGHTS: MockFight[] = [
	{
		id: PUBLIC_FIGHT_GRANGE_ID,
		encounter_id: 'grange-du-tournesol',
		author_id: PUBLIC_AUTHOR_ID,
		turns: 8,
		duration_seconds: 240,
		video_url: 'https://exemple.test/combat-grange.mp4',
		description: 'Combat contre le Tournesol Affamé.',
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
		published: true,
		created_at: KOULOSSE_AT,
		participants: [
			{ position: 1, class_id: 'feca', level: 200, stuff: null },
			{ position: 2, class_id: 'sacrieur', level: 200, stuff: null },
			{ position: 3, class_id: 'cra', level: 200, stuff: null }
		],
		achievement_ids: ['succes-koulosse']
	}
];

const USER = {
	id: TEST_USER.id,
	aud: 'authenticated',
	role: 'authenticated',
	email: TEST_USER.email,
	email_confirmed_at: CREATED_AT,
	phone: '',
	confirmed_at: CREATED_AT,
	last_sign_in_at: CREATED_AT,
	app_metadata: { provider: 'email', providers: ['email'] },
	user_metadata: {},
	identities: [],
	created_at: CREATED_AT,
	updated_at: CREATED_AT,
	is_anonymous: false
};

export type MockSupabase = {
	state: { fight: MockFight | null; admin: boolean };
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

function fightCatalogueRow(fight: MockFight) {
	const encounter = encounterFor(fight.encounter_id);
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
		bosses: encounter.bosses.map((boss) => boss.name),
		boss_details: encounter.bosses.map((boss) => ({ name: boss.name, image: boss.image })),
		achievements: achievementDetails.map((achievement) => achievement.name),
		achievement_details: achievementDetails,
		author_id: fight.author_id,
		author_name: profileName(fight.author_id),
		created_at: fight.created_at,
		group_size: fight.participants.length,
		min_level: fight.participants.length ? Math.min(...fight.participants.map((participant) => participant.level)) : 0,
		max_level: fight.participants.length ? Math.max(...fight.participants.map((participant) => participant.level)) : 0,
		search_text: normalize(`${encounter.title} ${encounter.bosses.map((boss) => boss.name).join(' ')}`)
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

function publicStats() {
	const fights = PUBLIC_FIGHTS;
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

function publicStatistics() {
	const fights = PUBLIC_FIGHTS;
	const stats = publicStats();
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
			const values = parseContainsList(raw);
			filtered = filtered.filter((row) => {
				const list = Array.isArray(row[key]) ? row[key] as string[] : [];
				return values.every((value) => list.includes(value));
			});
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

export async function startMockSupabase(port = MOCK_PORT): Promise<MockSupabase> {
	const state: { fight: MockFight | null; admin: boolean } = { fight: null, admin: false };

	const server = createServer(async (request, response) => {
		const method = request.method ?? 'GET';
		const url = new URL(request.url ?? '/', `http://127.0.0.1:${port}`);
		const path = url.pathname;

		if (path === '/health' && method === 'GET') {
			send(response, 200, { ok: true });
			return;
		}

		if (path === '/auth/v1/token' && method === 'POST') {
			const body = await readJson(request);
			if (url.searchParams.get('grant_type') === 'password') {
				if (body.email !== TEST_USER.email || body.password !== TEST_USER.password) {
					send(response, 400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
					return;
				}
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

		if (path.startsWith('/rest/v1/rpc/') && method === 'POST') {
			const fn = path.slice('/rest/v1/rpc/'.length);
			const body = await readJson(request);
			if (fn === 'search_dungeons') {
				const needle = normalize(String(body.p_query ?? '').trim());
				const matches = ENCOUNTERS.filter((encounter) => !needle
					|| normalize(`${encounter.title} ${encounter.bosses.map((boss) => boss.name).join(' ')}`).includes(needle)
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
				const count = ENCOUNTERS.filter((encounter) => !needle
					|| normalize(`${encounter.title} ${encounter.bosses.map((boss) => boss.name).join(' ')}`).includes(needle)
				).length;
				send(response, 200, count);
				return;
			}
			if (fn === 'get_public_stats') {
				send(response, 200, publicStats());
				return;
			}
			if (fn === 'get_public_statistics') {
				send(response, 200, publicStatistics());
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
					participants: participantsFrom(body.p_participants),
					achievement_ids: achievementIdsFrom(body.p_achievement_ids)
				};
				send(response, 200, null);
				return;
			}
			if (fn === 'admin_list_users') {
				send(response, 200, state.admin ? [{
					id: TEST_USER.id,
					email: null,
					display_name: TEST_USER.displayName,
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
				await readTableRows(request, response, PROFILES, params);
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
			if (table === 'banned_users' || table === 'fight_reports' || table === 'admin_audit_log') {
				send(response, 200, []);
				return;
			}
			if (table === 'fights') {
				await readTableRows(request, response, fight ? [ownFightRow(fight)] : [], params);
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
				const fights = [...PUBLIC_FIGHTS, ...(fight ? [fight] : [])].map(fightCatalogueRow);
				await readTableRows(request, response, fights, params);
				return;
			}
			send(response, 404, { message: `Table inconnue dans le mock : ${table}` });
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
