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

const ACCESS_TOKEN = 'e2e-access-token';
const CREATED_AT = '2026-01-01T10:00:00.000Z';
const ENCOUNTER = {
	id: 'grange-du-tournesol',
	title: 'Grange du Tournesol Affamé',
	kind: 'Donjon',
	level: 20,
	is_demo: false
};
const BOSSES = [{ name: 'Tournesol Affamé', image: null }];
const ACHIEVEMENT = {
	id: 'succes-tournesol',
	encounter_id: ENCOUNTER.id,
	name: 'Jardinier aguerri',
	image: null
};
const CLASSES = [
	{ id: 'iop', name: 'Iop', image: null },
	{ id: 'pandawa', name: 'Pandawa', image: null },
	{ id: 'cra', name: 'Crâ', image: null }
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

export type MockSupabase = {
	state: { fight: MockFight | null; admin: boolean };
	close: () => Promise<void>;
};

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

function asRecord(value: unknown): Record<string, unknown> {
	return value && typeof value === 'object' ? value as Record<string, unknown> : {};
}

function participantsFrom(value: unknown): MockParticipant[] {
	return (Array.isArray(value) ? value : []).map((raw, index) => {
		const participant = asRecord(raw);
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

function className(classId: string) {
	return CLASSES.find((entry) => entry.id === classId)?.name ?? classId;
}

function eqFilter(params: URLSearchParams, column: string) {
	const value = params.get(column);
	return value?.startsWith('eq.') ? value.slice(3) : value;
}

function fightCatalogueRow(fight: MockFight) {
	const achievementDetails = fight.achievement_ids.map((id) => {
		const achievement = id === ACHIEVEMENT.id ? ACHIEVEMENT : { id, name: id, image: null };
		return { id: achievement.id, name: achievement.name, image: achievement.image };
	});
	return {
		id: fight.id,
		encounter_id: fight.encounter_id,
		title: ENCOUNTER.title,
		kind: ENCOUNTER.kind,
		level: ENCOUNTER.level,
		is_demo: ENCOUNTER.is_demo,
		team: [...new Set(fight.participants.map((participant) => className(participant.class_id)))],
		participants: fight.participants.map((participant) => ({
			class_id: participant.class_id,
			name: className(participant.class_id),
			level: participant.level,
			stuff: participant.stuff,
			image: null
		})),
		turns: fight.turns,
		duration_seconds: fight.duration_seconds,
		video_url: fight.video_url,
		description: fight.description,
		bosses: BOSSES.map((boss) => boss.name),
		boss_details: BOSSES,
		achievements: achievementDetails.map((achievement) => achievement.name),
		achievement_details: achievementDetails,
		author_id: fight.author_id,
		author_name: TEST_USER.displayName,
		created_at: fight.created_at
	};
}

function ownFightRow(fight: MockFight) {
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
			title: ENCOUNTER.title,
			kind: ENCOUNTER.kind,
			level: ENCOUNTER.level,
			is_demo: ENCOUNTER.is_demo,
			bosses: BOSSES
		}
	};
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

export async function startMockSupabase(): Promise<MockSupabase> {
	const state: { fight: MockFight | null; admin: boolean } = { fight: null, admin: false };

	const server = createServer(async (request, response) => {
		const method = request.method ?? 'GET';
		const url = new URL(request.url ?? '/', MOCK_URL);
		const path = url.pathname;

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
				const query = String(body.p_query ?? '').toLocaleLowerCase('fr');
				const matches = !query || `${ENCOUNTER.title} ${BOSSES[0].name}`.toLocaleLowerCase('fr').includes(query);
				send(response, 200, matches ? [{
					...ENCOUNTER,
					bosses: BOSSES,
					total_count: 1
				}] : []);
				return;
			}
			if (fn === 'count_dungeons') {
				send(response, 200, 1);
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
				const id = eqFilter(params, 'id');
				send(response, 200, !id || id === TEST_USER.id
					? [{ id: TEST_USER.id, display_name: TEST_USER.displayName, created_at: CREATED_AT }]
					: []);
				return;
			}
			if (table === 'classes') {
				send(response, 200, CLASSES);
				return;
			}
			if (table === 'encounters') {
				const id = eqFilter(params, 'id');
				send(response, 200, !id || id === ENCOUNTER.id
					? [{ ...ENCOUNTER, bosses: BOSSES }]
					: []);
				return;
			}
			if (table === 'achievements') {
				send(response, 200, [ACHIEVEMENT]);
				return;
			}
			if (table === 'bosses') {
				send(response, 200, [{ id: 'tournesol-affame', encounter_id: ENCOUNTER.id, name: BOSSES[0].name, image: null }]);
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
				const id = eqFilter(params, 'id');
				const authorId = eqFilter(params, 'author_id');
				const rows = fight && (!id || id === fight.id) && (!authorId || authorId === fight.author_id)
					? [ownFightRow(fight)]
					: [];
				send(response, 200, rows);
				return;
			}
			if (table === 'fight_participants') {
				send(response, 200, fight ? fight.participants.map((participant) => ({ ...participant, fight_id: fight.id })) : []);
				return;
			}
			if (table === 'fight_achievements') {
				send(response, 200, fight ? fight.achievement_ids.map((achievementId) => ({ fight_id: fight.id, achievement_id: achievementId })) : []);
				return;
			}
			if (table === 'fight_catalogue') {
				const id = eqFilter(params, 'id');
				const authorId = eqFilter(params, 'author_id');
				const rows = fight && (!id || id === fight.id) && (!authorId || authorId === fight.author_id)
					? [fightCatalogueRow(fight)]
					: [];
				send(response, 200, rows);
				return;
			}
			send(response, 404, { message: `Table inconnue dans le mock : ${table}` });
			return;
		}

		send(response, 404, { message: `Requête inattendue dans le mock : ${method} ${path}` });
	});

	await new Promise<void>((resolve, reject) => {
		server.once('error', reject);
		server.listen(MOCK_PORT, '127.0.0.1', () => resolve());
	});

	return {
		state,
		close: () => new Promise<void>((resolve, reject) => {
			server.close((error) => error ? reject(error) : resolve());
		})
	};
}
