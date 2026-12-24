import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { GUIDE_LIMIT_DAILY, GUIDE_LIMIT_PER_TARGET } from '../../src/lib/limits.ts';
import { TERMS_VERSION } from '../../src/lib/legal.ts';
import { filterRows, parseInList, readJson, readTableRows, send } from './mock-http.ts';
import {
	ACCESS_TOKEN,
	ACTIVITY_END,
	CLASSES,
	CREATED_AT,
	ENCOUNTERS,
	GRANGE_AT,
	KOULOSSE_AT,
	MOCK_PORT,
	PROFILES,
	PUBLIC_AUTHOR_ID,
	PUBLIC_FIGHTS,
	PUBLIC_FIGHT_GRANGE_ID,
	PUBLIC_FIGHT_KOULOSSE_ID,
	PUBLIC_SCREENSHOTS,
	PUBLIC_TIMESTAMPS,
	TEST_FIGHT_ID,
	TEST_USER,
	TINY_PNG,
	USER,
	achievementIdsFrom,
	allDungeonBadges,
	applyFixtureOrigin,
	dungeonBadges,
	encounterFor,
	fightCatalogueRow,
	normalize,
	ownFightRow,
	participantsFrom,
	profileAvatar,
	profileName,
	publicEncounterRow,
	publicStatistics,
	publicStats,
	sessionPayload,
	setMockOrigin
} from './mock-fixtures.ts';
import type { MockFavorite, MockFight, MockFollow, MockGuideEntry, MockProfile, MockRemovalRequest, MockReport, MockSavedFilter, MockScreenshot, MockSupabase, MockSupportEntry, MockTimestamp } from './mock-fixtures.ts';
export * from './mock-fixtures.ts';

export async function startMockSupabase(port = MOCK_PORT, options: { extraPublicFights?: number } = {}): Promise<MockSupabase> {
	setMockOrigin(`http://127.0.0.1:${port}`);
	applyFixtureOrigin();
	const sessions = new Map<string, string>();
	const sessionProviders = new Map<string, string>();
	const pendingProviders = new Map<string, string>();
	const startSession = (userId?: string, provider = 'google') => {
		const token = ACCESS_TOKEN + randomUUID();
		const authorization = 'Bearer ' + token;
		sessions.set(authorization, userId ?? state.sessionUserId ?? TEST_USER.id);
		sessionProviders.set(authorization, provider);
		return sessionPayload(token);
	};
	const currentUserId = (request: IncomingMessage) => sessions.get(request.headers.authorization ?? '') ?? state.sessionUserId ?? TEST_USER.id;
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
				id: '55555555-5555-4555-8555-555555555551',
				target_type: 'dungeon',
				target_id: 'grange-du-tournesol',
				kind: 'tip',
				title: 'Astuce boss',
				body: 'Garde ton soin pour la phase finale du Tournesol.',
				url: null,
				author_id: PUBLIC_AUTHOR_ID,
				created_at: GRANGE_AT
			},
			{
				id: '55555555-5555-4555-8555-555555555552',
				target_type: 'dungeon',
				target_id: 'grange-du-tournesol',
				kind: 'resource',
				title: 'Guide vidéo Grange',
				body: 'Stratégie complète en vidéo.',
				url: 'https://exemple.test/guide-grange',
				author_id: PUBLIC_AUTHOR_ID,
				created_at: GRANGE_AT
			},
			{
				id: '55555555-5555-4555-8555-555555555553',
				target_type: 'class',
				target_id: 'cra',
				kind: 'tip',
				title: 'Positionnement du Crâ',
				body: 'Reste à distance et cible les ennemis les plus faibles.',
				url: null,
				author_id: PUBLIC_AUTHOR_ID,
				created_at: GRANGE_AT
			},
			{
				id: '55555555-5555-4555-8555-555555555554',
				target_type: 'achievement',
				target_id: 'succes-koulosse',
				kind: 'resource',
				title: 'Guide du succès Koulosse',
				body: 'Astuces pour réussir sans faute.',
				url: 'https://exemple.test/guide-koulosse',
				author_id: PUBLIC_AUTHOR_ID,
				created_at: KOULOSSE_AT
			}
		],
		notifications: [
			{
				id: '44444444-4444-4444-8444-444444444441',
				user_id: TEST_USER.id,
				author_id: PUBLIC_AUTHOR_ID,
				fight_id: PUBLIC_FIGHT_GRANGE_ID,
				type: 'fight_updated',
				changes: ['turns', 'video'],
				created_at: GRANGE_AT,
				read_at: null
			},
			{
				id: '44444444-4444-4444-8444-444444444442',
				user_id: TEST_USER.id,
				author_id: PUBLIC_AUTHOR_ID,
				fight_id: PUBLIC_FIGHT_KOULOSSE_ID,
				type: 'new_fight',
				changes: [],
				created_at: KOULOSSE_AT,
				read_at: null
			}
		],
		savedFilters: [],
		supportEntries: [
			{
				id: '66666666-6666-4666-8666-666666666660',
				kind: 'link',
				title: 'Ko-fi',
				description: 'Offre-moi un café ou soutiens Dofight sur Ko-fi.',
				url: 'https://ko-fi.com/dofightsite',
				image_url: null,
				embed_url: null,
				adsense_client: null,
				adsense_slot: null,
				active: true,
				sort_order: -10,
				created_at: GRANGE_AT,
				updated_at: GRANGE_AT
			},
			{
				id: '66666666-6666-4666-8666-666666666661',
				kind: 'link',
				title: 'Cagnotte de test',
				description: 'Aide à financer l’hébergement de Dofight.',
				url: 'https://exemple.test/cagnotte',
				image_url: null,
				embed_url: null,
				adsense_client: null,
				adsense_slot: null,
				active: true,
				sort_order: 0,
				created_at: GRANGE_AT,
				updated_at: GRANGE_AT
			},
			{
				id: '66666666-6666-4666-8666-666666666662',
				kind: 'ad',
				title: 'Publicité partenaire',
				description: 'Emplacement publicitaire simulé.',
				url: null,
				image_url: null,
				embed_url: 'https://googleads.g.doubleclick.net/emplacement',
				adsense_client: null,
				adsense_slot: null,
				active: true,
				sort_order: 0,
				created_at: GRANGE_AT,
				updated_at: GRANGE_AT
			},
			{
				id: '66666666-6666-4666-8666-666666666663',
				kind: 'ad',
				title: 'Annonce AdSense de test',
				description: '',
				url: null,
				image_url: null,
				embed_url: null,
				adsense_client: 'ca-pub-1234567890123456',
				adsense_slot: '1234567890',
				active: true,
				sort_order: 1,
				created_at: GRANGE_AT,
				updated_at: GRANGE_AT
			}
		],
		termsAcceptedVersion: TERMS_VERSION,
		moderatorUsers: [],
		removals: [],
		sanctions: [],
		bannedUsers: [],
		adminAudit: [
			{
				id: 2,
				admin_id: TEST_USER.id,
				action: 'UPDATE',
				table_name: 'encounters',
				row_id: 'grange-du-tournesol',
				details: {
					old: { title: 'Ancienne grange', level: 40 },
					new: { title: 'Grange du Tournesol Affamé', level: 40 }
				},
				created_at: GRANGE_AT
			},
			{
				id: 1,
				admin_id: TEST_USER.id,
				action: 'INSERT',
				table_name: 'support_entries',
				row_id: '66666666-6666-4666-8666-666666666660',
				details: {
					old: null,
					new: { title: 'Ko-fi', kind: 'link', active: true }
				},
				created_at: GRANGE_AT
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
			if (provider !== 'google' || !redirectTo || !codeChallenge || codeChallengeMethod !== 's256') {
				send(response, 400, { error: 'invalid_request', error_description: 'Flux OAuth Google PKCE requis.' });
				return;
			}
			let target: URL;
			try {
				target = new URL(redirectTo);
			} catch {
				send(response, 400, { error: 'invalid_request', error_description: 'URL de redirection invalide.' });
				return;
			}
			if (state.oauthError === 'unavailable') {
				send(response, 503, { error: 'server_error', error_description: 'Google indisponible.' });
				return;
			}
			if (state.oauthError === 'denied') {
				target.searchParams.set('error', 'access_denied');
				target.searchParams.set('error_description', 'The resource owner or authorization server denied the request');
				response.writeHead(302, { location: target.toString() });
				response.end();
				return;
			}
			const code = 'e2e-google-code';
			pendingProviders.set(code, 'google');
			target.searchParams.set('code', code);
			response.writeHead(302, { location: target.toString() });
			response.end();
			return;
		}
		if (path === '/auth/v1/token' && method === 'POST') {
			const body = await readJson(request);
			const grantType = url.searchParams.get('grant_type');
			if (grantType === 'pkce') {
				const provider = typeof body.auth_code === 'string' ? pendingProviders.get(body.auth_code) : undefined;
				if (!provider || typeof body.code_verifier !== 'string' || body.code_verifier.length < 20) {
					send(response, 400, { code: 400, error_code: 'invalid_grant', msg: 'Invalid PKCE code exchange' });
					return;
				}
				pendingProviders.delete(body.auth_code as string);
				const loginUserId = state.loginUserId;
				state.loginUserId = undefined;
				send(response, 200, startSession(loginUserId, provider));
				return;
			}
			if (grantType === 'refresh_token') {
				send(response, 200, startSession());
				return;
			}
			send(response, 400, { code: 400, error_code: 'unsupported_grant_type', msg: 'Unsupported grant type' });
			return;
		}
		if (path === '/auth/v1/user' && method === 'GET') {
			if (sessions.has(request.headers.authorization ?? '')) {
				const provider = sessionProviders.get(request.headers.authorization ?? '') ?? 'google';
				send(response, 200, { ...USER, app_metadata: { provider, providers: [provider] }, id: sessions.get(request.headers.authorization ?? '') ?? state.sessionUserId ?? USER.id });
				return;
			}
			send(response, 401, { code: 401, error_code: 'bad_jwt', msg: 'Invalid JWT' });
			return;
		}
		if (path === '/auth/v1/logout' && method === 'POST') {
			const authorization = request.headers.authorization ?? '';
			if (url.searchParams.get('scope') === 'global') {
				const userId = sessions.get(authorization) ?? state.sessionUserId ?? TEST_USER.id;
				for (const [token, owner] of sessions) if (owner === userId) sessions.delete(token);
			} else sessions.delete(authorization);
			send(response, 204);
			return;
		}

		if ((path.startsWith('/storage/v1/object/public/fight-screenshots/') || path.startsWith('/storage/v1/object/fight-screenshots/')) && method === 'GET') {
			response.writeHead(200, { 'content-type': 'image/png', 'content-length': TINY_PNG.length, 'cache-control': 'public, max-age=60' });
			response.end(TINY_PNG);
			return;
		}
		if (path.startsWith('/storage/v1/object/fight-screenshots/') && (method === 'POST' || method === 'PUT')) {
			for await (const _chunk of request) {
				/* corps ignoré */
			}
			if (state.quota) {
				send(response, 507, { message: 'Storage quota exceeded', statusCode: '507' });
				return;
			}
			const key = decodeURIComponent(path.slice('/storage/v1/object/fight-screenshots/'.length));
			send(response, 200, { Key: 'fight-screenshots/' + key, Id: randomUUID() });
			return;
		}
		if (path === '/storage/v1/object/fight-screenshots' && method === 'DELETE') {
			const { prefixes } = await readJson(request);
			send(
				response,
				200,
				(prefixes as string[]).map((name) => ({ name }))
			);
			return;
		}

		if (path.startsWith('/rest/v1/rpc/') && method === 'POST') {
			let fn = path.slice('/rest/v1/rpc/'.length);
			const body = await readJson(request);
			const callerId = currentUserId(request);
			const isStaff = state.admin || state.moderatorUsers.includes(callerId);
			if (fn === 'current_staff_role') {
				const banned = state.bannedUsers.some((entry) => entry.user_id === callerId && (!entry.expires_at || Date.parse(entry.expires_at) > Date.now()));
				send(response, 200, banned ? null : state.admin ? 'admin' : state.moderatorUsers.includes(callerId) ? 'moderator' : null);
				return;
			}
			if (fn === 'consume_rate_limit') {
				send(response, 200, [{ allowed: true, retry_after: 0 }]);
				return;
			}
			if (fn === 'consume_write_budget' || fn === 'phase_b_health') {
				send(response, 200, fn === 'phase_b_health' || (!state.rejectWrites && (state.remainingWrites === undefined || state.remainingWrites-- > 0)));
				return;
			}
			if (fn === 'begin_account_deletion') {
				send(response, 200, []);
				return;
			}
			if (fn === 'delete_own_account') {
				for (const [token, userId] of sessions) if (userId === callerId) sessions.delete(token);
				state.sessionUserId = randomUUID();
				send(response, 200, null);
				return;
			}
			const saving = fn === 'save_publication';
			if (saving) {
				state.publicationCount = (state.publicationCount ?? 0) + 1;
				Object.assign(body, body.p_fields);
				fn = body.p_fight_id ? 'update_fight' : 'create_fight';
				if (Array.isArray(body.p_images)) {
					const old = state.screenshots;
					state.screenshots = [...old.filter((row) => row.fight_id !== TEST_FIGHT_ID), ...body.p_images.map((item) => ({ ...old.find((row) => row.id === item.id), id: item.id ?? randomUUID(), storage_path: item.path ?? old.find((row) => row.id === item.id)?.storage_path, fight_id: TEST_FIGHT_ID, kind: item.kind, position: item.position, caption: item.caption, created_at: CREATED_AT }))];
				}
			}
			if (fn === 'search_dungeons') {
				const needle = normalize(String(body.p_query ?? '').trim());
				const matches = ENCOUNTERS.filter((encounter) => encounter.kind === 'Donjon' && (!needle || normalize(`${encounter.title} ${encounter.bosses.map((boss) => boss.name).join(' ')}`).includes(needle))).sort((left, right) => left.title.localeCompare(right.title, 'fr') || left.id.localeCompare(right.id));
				const limit = Math.max(1, Math.min(Number(body.p_limit ?? 20) || 20, 50));
				const offset = Math.max(0, Number(body.p_offset ?? 0) || 0);
				send(
					response,
					200,
					matches.slice(offset, offset + limit).map((encounter) => ({
						...publicEncounterRow(encounter),
						total_count: matches.length
					}))
				);
				return;
			}
			if (fn === 'count_dungeons') {
				const needle = normalize(String(body.p_query ?? '').trim());
				const count = ENCOUNTERS.filter((encounter) => encounter.kind === 'Donjon' && (!needle || normalize(`${encounter.title} ${encounter.bosses.map((boss) => boss.name).join(' ')}`).includes(needle))).length;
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
				const points = Array.from({ length: size }, (_, index) => ({
					bucket_start: new Date(ACTIVITY_END - (size - 1 - index) * stepMs).toISOString(),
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
				const rows = [...grouped.entries()]
					.map(([authorId, entry]) => ({
						author_id: authorId,
						display_name: profileName(authorId) ?? TEST_USER.displayName,
						author_avatar_url: profileAvatar(authorId),
						fight_count: entry.fight_count,
						dungeon_count: entry.dungeonIds.size,
						achievement_count: entry.achievementIds.size,
						favorite_count: entry.favorite_count,
						total_duration_seconds: entry.total_duration_seconds
					}))
					.sort((left, right) => right.fight_count - left.fight_count || right.favorite_count - left.favorite_count || right.achievement_count - left.achievement_count || right.total_duration_seconds - left.total_duration_seconds || left.display_name.localeCompare(right.display_name, 'fr'));
				send(
					response,
					200,
					rows.map((row, index) => ({ rank_position: index + 1, ...row }))
				);
				return;
			}
			if (fn === 'list_public_achievements' || fn === 'count_public_achievements') {
				const needle = normalize(String(body.p_query ?? '').trim());
				const all = ENCOUNTERS.flatMap((encounter) =>
					encounter.achievements.map((achievement) => ({
						id: achievement.id,
						encounter_id: achievement.encounter_id,
						name: achievement.name,
						image: achievement.image,
						encounter_title: encounter.title
					}))
				)
					.filter((achievement) => !needle || normalize(`${achievement.name} ${achievement.encounter_title}`).includes(needle))
					.sort((left, right) => left.encounter_title.localeCompare(right.encounter_title, 'fr') || left.name.localeCompare(right.name, 'fr') || left.id.localeCompare(right.id));
				if (fn === 'count_public_achievements') {
					send(response, 200, all.length);
					return;
				}
				const limit = Math.max(1, Math.min(Number(body.p_limit ?? 60) || 60, 100));
				const offset = Math.max(0, Number(body.p_offset ?? 0) || 0);
				send(
					response,
					200,
					all.slice(offset, offset + limit).map((achievement) => ({ ...achievement, total_count: all.length }))
				);
				return;
			}
			if (fn === 'find_duplicate_video') {
				send(response, 200, []);
				return;
			}
			if (fn === 'create_fight') {
				if (state.bannedUsers.some((entry) => entry.user_id === callerId && (!entry.expires_at || Date.parse(entry.expires_at) > Date.now()))) return rpcError('BANNED');
				state.fight = {
					id: TEST_FIGHT_ID,
					encounter_id: String(body.p_encounter_id ?? ''),
					author_id: callerId,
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
				send(response, 200, saving ? TEST_FIGHT_ID : null);
				return;
			}
			if (fn === 'notify_fight_screenshots') {
				const fightId = String(body.p_fight_id ?? '');
				if (state.fight && state.fight.id === fightId && state.fight.published) {
					const now = new Date().toISOString();
					for (const follow of state.follows.filter((entry) => entry.author_id === state.fight?.author_id)) {
						state.notifications.unshift({
							id: crypto.randomUUID(),
							user_id: follow.follower_id,
							author_id: state.fight.author_id,
							fight_id: fightId,
							type: 'fight_updated',
							changes: ['screenshots'],
							created_at: now,
							read_at: null
						});
					}
				}
				send(response, 200, null);
				return;
			}
			if (fn === 'get_fight_favorite_count') {
				const fightId = String(body.p_fight_id ?? '');
				const published = publicFights.some((entry) => entry.id === fightId && entry.published) || Boolean(state.fight && state.fight.id === fightId && state.fight.published);
				send(response, 200, published ? state.favorites.filter((favorite) => favorite.fight_id === fightId).length : 0);
				return;
			}
			if (fn === 'get_author_follower_count') {
				const authorId = String(body.p_author_id ?? '');
				send(response, 200, state.follows.filter((follow) => follow.author_id === authorId).length);
				return;
			}
			if (fn === 'admin_list_users') {
				if (!isStaff) {
					send(response, 200, []);
					return;
				}
				const userIds = [...new Set([TEST_USER.id, ...profiles.map((profile) => profile.id)])];
				send(
					response,
					200,
					userIds.map((id) => {
						const profile = profiles.find((entry) => entry.id === id);
						const ban = state.bannedUsers.find((entry) => entry.user_id === id && (!entry.expires_at || Date.parse(entry.expires_at) > Date.now()));
						return {
							id,
							display_name: id === TEST_USER.id ? (profile?.display_name ?? TEST_USER.displayName) : (profile?.display_name ?? 'Membre'),
							avatar_url: profile?.avatar_url ?? profileAvatar(id),
							created_at: profile?.created_at ?? CREATED_AT,
							publications: [...publicFights, ...(state.fight?.published ? [state.fight] : [])].filter((entry) => entry.author_id === id).length,
							banned: Boolean(ban),
							ban_reason: ban?.reason ?? null,
							admin: state.admin && id === callerId,
							moderator: state.moderatorUsers.includes(id)
						};
					})
				);
				return;
			}
			const audit = (action: string, tableName: string, rowId: string, details: Record<string, unknown>) => {
				state.adminAudit.unshift({ id: Math.max(0, ...state.adminAudit.map((entry) => entry.id)) + 1, admin_id: callerId, action, table_name: tableName, row_id: rowId, details, created_at: new Date().toISOString() });
			};
			const rpcError = (message: string) => send(response, 400, { code: 'P0001', message });
			if (fn === 'accept_terms') {
				const version = String(body.p_version ?? '').trim();
				if (!version) {
					rpcError('INVALID_VERSION');
					return;
				}
				state.termsAcceptedVersion = version;
				send(response, 200, true);
				return;
			}
			if (fn === 'submit_removal_request') {
				const name = String(body.p_requester_name ?? '').trim();
				const email = String(body.p_requester_email ?? '')
					.trim()
					.toLowerCase();
				const targetType = String(body.p_target_type ?? '').trim();
				const targetUrl = String(body.p_target_url ?? '').trim();
				const targetLabel = String(body.p_target_label ?? '').trim();
				const message = String(body.p_message ?? '').trim();
				if (name.length < 2 || name.length > 80) return rpcError('INVALID_NAME');
				if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 254) return rpcError('INVALID_EMAIL');
				if (!['fight', 'screenshot', 'profile', 'guide_entry', 'timestamp', 'record', 'other'].includes(targetType)) return rpcError('INVALID_TARGET');
				if (targetUrl.length > 500 || targetLabel.length > 200) return rpcError('INVALID_TARGET');
				if (targetUrl && !/^https?:\/\//i.test(targetUrl)) return rpcError('INVALID_URL');
				if (message.length < 20 || message.length > 2000) return rpcError('INVALID_MESSAGE');
				const recent = state.removals.filter((entry) => entry.requester_email === email && Date.parse(entry.created_at) > Date.now() - 86400000).length;
				if (recent >= 5) return rpcError('RATE_DAILY');
				const row: MockRemovalRequest = { id: randomUUID(), requester_name: name, requester_email: email, target_type: targetType, target_url: targetUrl, target_label: targetLabel, message, status: 'open', created_at: new Date().toISOString(), handled_at: null, handled_by: null, handling_note: '' };
				state.removals.unshift(row);
				send(response, 200, row.id);
				return;
			}
			if (fn === 'moderate_profile') {
				if (!isStaff) return rpcError('FORBIDDEN');
				const userId = String(body.p_user_id ?? '');
				if (userId === callerId) return rpcError('SELF_MODERATION');
				const target = profiles.find((entry) => entry.id === userId);
				if (!target) return rpcError('NOT_FOUND');
				const reason = String(body.p_reason ?? '').trim();
				if (reason.length < 3 || reason.length > 500) return rpcError('INVALID_REASON');
				target.bio = '';
				target.links = [];
				target.avatar_url = null;
				target.display_name = 'Compte modéré ' + userId.slice(0, 8);
				audit('MODERATE_PROFILE', 'profiles', userId, { user_id: userId, reason });
				send(response, 200, null);
				return;
			}
			if (fn === 'moderate_fight') {
				if (!isStaff) return rpcError('FORBIDDEN');
				const fightId = String(body.p_fight_id ?? '');
				const published = Boolean(body.p_published);
				const target = state.fight?.id === fightId ? state.fight : publicFights.find((entry) => entry.id === fightId);
				if (!target) return rpcError('NOT_FOUND');
				target.published = published;
				audit(published ? 'MODERATE_RESTORE' : 'MODERATE_HIDE', 'fights', fightId, { published, reason: String(body.p_reason ?? '') });
				send(response, 200, null);
				return;
			}
			if (fn === 'moderate_capture') {
				if (!isStaff) return rpcError('FORBIDDEN');
				const captureId = String(body.p_capture ?? '');
				const fightId = String(body.p_fight ?? '');
				const index = state.screenshots.findIndex((shot) => shot.id === captureId && shot.fight_id === fightId);
				if (index === -1) return rpcError('NOT_FOUND');
				const [removed] = state.screenshots.splice(index, 1);
				audit('MODERATE_CAPTURE', 'fight_screenshots', captureId, { fight_id: fightId, reason: String(body.p_reason ?? '') });
				send(response, 200, removed?.storage_path ?? '');
				return;
			}
			if (fn === 'moderate_warn_user' || fn === 'moderate_suspend_user' || fn === 'moderate_ban_user' || fn === 'moderate_lift_user') {
				if (!isStaff) return rpcError('FORBIDDEN');
				if (fn === 'moderate_ban_user' && !state.admin) return rpcError('FORBIDDEN');
				const userId = String(body.p_user_id ?? '');
				const currentUserId = callerId;
				if (userId === currentUserId && fn !== 'moderate_lift_user') return rpcError('SELF_MODERATION');
				const targetExists = userId === TEST_USER.id || profiles.some((profile) => profile.id === userId);
				if (!targetExists) return rpcError('NOT_FOUND');
				const reason = String(body.p_reason ?? '').trim();
				if (fn !== 'moderate_lift_user' && (reason.length < 3 || reason.length > 500)) return rpcError('INVALID_REASON');
				const nowIso = new Date().toISOString();
				if (fn === 'moderate_warn_user') {
					const id = randomUUID();
					state.sanctions.unshift({ id, user_id: userId, kind: 'warning', reason, issued_by: currentUserId, issued_at: nowIso, expires_at: null, lifted_at: null, lifted_by: null, lift_reason: '' });
					audit('MODERATE_WARNING', 'user_sanctions', id, { user_id: userId, reason });
					send(response, 200, id);
					return;
				}
				if (fn === 'moderate_suspend_user') {
					const days = Number(body.p_days);
					if (!Number.isInteger(days) || days < 1 || days > 365) return rpcError('INVALID_DURATION');
					const expiresAt = new Date(Date.now() + days * 86400000).toISOString();
					state.bannedUsers = [...state.bannedUsers.filter((entry) => entry.user_id !== userId), { user_id: userId, reason, banned_by: currentUserId, created_at: nowIso, expires_at: expiresAt }];
					const id = randomUUID();
					state.sanctions.unshift({ id, user_id: userId, kind: 'suspension', reason, issued_by: currentUserId, issued_at: nowIso, expires_at: expiresAt, lifted_at: null, lifted_by: null, lift_reason: '' });
					audit('MODERATE_SUSPEND', 'user_sanctions', id, { user_id: userId, reason, expires_at: expiresAt });
					send(response, 200, id);
					return;
				}
				if (fn === 'moderate_ban_user') {
					state.bannedUsers = [...state.bannedUsers.filter((entry) => entry.user_id !== userId), { user_id: userId, reason, banned_by: currentUserId, created_at: nowIso, expires_at: null }];
					const id = randomUUID();
					state.sanctions.unshift({ id, user_id: userId, kind: 'suspension', reason, issued_by: currentUserId, issued_at: nowIso, expires_at: null, lifted_at: null, lifted_by: null, lift_reason: '' });
					audit('BAN_USER', 'user_sanctions', id, { user_id: userId, reason, permanent: true });
					send(response, 200, id);
					return;
				}
				const hasBan = state.bannedUsers.some((entry) => entry.user_id === userId);
				if (!hasBan) return rpcError('NOT_SUSPENDED');
				state.bannedUsers = state.bannedUsers.filter((entry) => entry.user_id !== userId);
				state.sanctions = state.sanctions.map((entry) => (entry.user_id === userId && entry.kind === 'suspension' && !entry.lifted_at ? { ...entry, lifted_at: nowIso, lifted_by: currentUserId, lift_reason: reason } : entry));
				audit('MODERATE_LIFT', 'user_sanctions', userId, { user_id: userId, reason });
				send(response, 200, null);
				return;
			}
			send(response, 404, { message: `RPC inconnue dans le mock : ${fn}` });
			return;
		}

		if (path.startsWith('/rest/v1/') && method === 'HEAD') {
			const table = path.slice('/rest/v1/'.length);
			const params = url.searchParams;
			const fight = state.fight;
			let rows: Record<string, unknown>[] = [];
			if (table === 'user_notifications') rows = state.notifications as unknown as Record<string, unknown>[];
			else if (table === 'fight_reports') rows = state.reports as unknown as Record<string, unknown>[];
			else if (table === 'fights') rows = [...publicFights, ...(fight ? [fight] : [])].map(ownFightRow);
			else if (table === 'profiles') rows = profiles as unknown as Record<string, unknown>[];
			const total = filterRows(rows, params).length;
			response.writeHead(200, { 'content-range': `*/${total}` });
			response.end();
			return;
		}

		if (path.startsWith('/rest/v1/') && method === 'GET') {
			const table = path.slice('/rest/v1/'.length);
			const params = url.searchParams;
			const fight = state.fight;
			if (table === 'account_removals') {
				await readTableRows(request, response, [], params);
				return;
			}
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
			if (table === 'site_settings') {
				send(response, 200, [{ id: true, global_message: '', maintenance_mode: 'normal', suspend_signups: false, suspend_publications: false, suspend_screenshots: false, suspend_ads: false }]);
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
				await readTableRows(
					request,
					response,
					ENCOUNTERS.flatMap((encounter) => encounter.achievements),
					params
				);
				return;
			}
			if (table === 'bosses') {
				await readTableRows(
					request,
					response,
					ENCOUNTERS.flatMap((encounter) => encounter.bosses.map((boss) => ({ id: boss.id, encounter_id: encounter.id, name: boss.name, image: boss.image }))),
					params
				);
				return;
			}
			if (table === 'admin_users') {
				send(response, 200, state.admin ? [{ id: TEST_USER.id }] : []);
				return;
			}
			if (table === 'banned_users') {
				await readTableRows(request, response, state.bannedUsers as unknown as Record<string, unknown>[], params);
				return;
			}
			if (table === 'moderator_users') {
				await readTableRows(
					request,
					response,
					state.moderatorUsers.map((id) => ({ id, created_at: CREATED_AT })),
					params
				);
				return;
			}
			if (table === 'user_sanctions') {
				await readTableRows(request, response, state.sanctions as unknown as Record<string, unknown>[], params);
				return;
			}
			if (table === 'removal_requests') {
				await readTableRows(request, response, state.removals as unknown as Record<string, unknown>[], params);
				return;
			}
			if (table === 'terms_acceptances') {
				const rows = state.termsAcceptedVersion ? [{ user_id: currentUserId(request), version: state.termsAcceptedVersion, accepted_at: CREATED_AT }] : [];
				await readTableRows(request, response, rows, params);
				return;
			}
			if (table === 'admin_audit_log') {
				await readTableRows(request, response, state.adminAudit as unknown as Record<string, unknown>[], params);
				return;
			}
			if (table === 'fight_reports') {
				const rows = state.reports.map((report) => {
					const reported = report.fight_id ? [...publicFights, ...(fight ? [fight] : [])].find((entry) => entry.id === report.fight_id) : null;
					const encounter = reported ? encounterFor(reported.encounter_id) : null;
					const targetType = report.target_type ?? (report.fight_id ? 'fight' : 'other');
					return {
						...report,
						target_type: targetType,
						target_id: report.target_id ?? report.fight_id ?? '',
						target_label: report.target_label ?? '',
						fights: reported ? { published: reported.published, encounters: encounter ? { title: encounter.title } : null } : null
					};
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
				const rows = fight ? fight.achievement_ids.map((achievementId) => ({ fight_id: fight.id, achievement_id: achievementId })) : [];
				await readTableRows(request, response, rows, params);
				return;
			}
			if (table === 'fight_catalogue') {
				const allFights = [...publicFights, ...(fight ? [fight] : [])];
				const fights = allFights.filter((entry) => entry.published).map((entry) => fightCatalogueRow(entry, allFights));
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
						const duplicate = profiles.some((profile) => !matching.includes(profile) && profile.display_name.trim().toLowerCase() === displayName.trim().toLowerCase());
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
							links: Array.isArray(body.links) ? body.links.map((link) => ({ label: String((link as { label?: unknown }).label ?? ''), url: String((link as { url?: unknown }).url ?? '') })) : profile.links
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
				if (table === 'removal_requests') {
					const updated: MockRemovalRequest[] = [];
					state.removals = state.removals.map((entry) => {
						if (!matches(entry as unknown as Record<string, unknown>)) return entry;
						const next = { ...entry, ...body } as MockRemovalRequest;
						updated.push(next);
						return next;
					});
					if (params.has('select')) send(response, 200, updated);
					else send(response, 204);
					return;
				}
				if (table === 'fight_reports') {
					const updated: MockReport[] = [];
					state.reports = state.reports.map((entry) => {
						if (!matches(entry as unknown as Record<string, unknown>)) return entry;
						const next = { ...entry, ...body } as MockReport;
						updated.push(next);
						return next;
					});
					if (params.has('select')) send(response, 200, updated);
					else send(response, 204);
					return;
				}
				if (table === 'user_notifications') {
					state.notifications = state.notifications.map((notification) => (matches(notification as unknown as Record<string, unknown>) ? { ...notification, read_at: body.read_at ? String(body.read_at) : notification.read_at } : notification));
				}
				send(response, 204);
				return;
			}
			if (method === 'POST') {
				const body = await readJson(request);
				const input = Array.isArray(body) ? (body as Record<string, unknown>[]) : [body];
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
					const duplicate = profiles.some((profile) => profile.id !== id && profile.display_name.trim().toLowerCase() === displayName.trim().toLowerCase());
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
						target_type: item.target_type === 'class' || item.target_type === 'achievement' ? item.target_type : 'dungeon',
						target_id: String(item.target_id ?? ''),
						kind: item.kind === 'resource' ? 'resource' : 'tip',
						title: String(item.title ?? ''),
						body: String(item.body ?? ''),
						url: item.url ? String(item.url) : null,
						author_id: String(item.author_id ?? TEST_USER.id),
						created_at: now
					};
					// Limites du trigger SQL prepare_guide_entry partagées via src/lib/limits.ts.
					const sameTarget = state.guideEntries.filter((entry) => entry.author_id === row.author_id && entry.target_type === row.target_type && entry.target_id === row.target_id).length;
					if (sameTarget >= GUIDE_LIMIT_PER_TARGET) {
						send(response, 400, { code: 'P0001', message: 'RATE_TARGET' });
						return;
					}
					if (state.guideEntries.filter((entry) => entry.author_id === row.author_id).length >= GUIDE_LIMIT_DAILY) {
						send(response, 400, { code: 'P0001', message: 'RATE_DAILY' });
						return;
					}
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
					const adsenseOk = (adsenseClient === null && adsenseSlot === null) || (Boolean(adsenseClient && /^ca-pub-[0-9]{16}$/.test(adsenseClient)) && Boolean(adsenseSlot && /^[0-9]{6,20}$/.test(adsenseSlot)));
					const shapeOk =
						kind === 'link'
							? Boolean(url) && imageUrl === null && embedUrl === null && adsenseClient === null && adsenseSlot === null
							: (Boolean(embedUrl) && url === null && imageUrl === null && adsenseClient === null && adsenseSlot === null) || (embedUrl === null && Boolean(url) && Boolean(imageUrl) && adsenseClient === null && adsenseSlot === null) || (embedUrl === null && url === null && imageUrl === null && Boolean(adsenseClient) && Boolean(adsenseSlot));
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
						id: randomUUID(),
						kind,
						title,
						description,
						url,
						image_url: imageUrl,
						embed_url: embedUrl,
						adsense_client: adsenseClient,
						adsense_slot: adsenseSlot,
						active: Boolean(item.active),
						sort_order: sortOrder,
						created_at: now,
						updated_at: now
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
					const authorId = currentUserId(request);
					if (String(item.author_id ?? '') === authorId && state.bannedUsers.some((entry) => entry.user_id === authorId && (!entry.expires_at || Date.parse(entry.expires_at) > Date.now()))) {
						send(response, 400, { code: 'P0001', message: 'BANNED' });
						return;
					}
					const row: MockTimestamp = {
						id: randomUUID(),
						fight_id: String(item.fight_id ?? ''),
						author_id: item.author_id ? String(item.author_id) : null,
						title: String(item.title ?? 'Repères'),
						label: String(item.label ?? ''),
						seconds: Number(item.seconds ?? 0),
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
						id: randomUUID(),
						fight_id: String(item.fight_id ?? ''),
						storage_path: String(item.storage_path ?? ''),
						kind: item.kind === 'autre' ? 'autre' : 'fin_combat',
						caption: String(item.caption ?? ''),
						position: Number(item.position ?? 0),
						created_at: now
					};
					state.screenshots.push(row);
					send(response, 201, [row]);
					return;
				}
				if (table === 'fight_reports') {
					const item = input[0] ?? {};
					const targetType = String(item.target_type ?? (item.fight_id ? 'fight' : 'other'));
					const targetId = String(item.target_id ?? item.fight_id ?? '');
					const reporterId = String(item.reporter_id ?? '');
					if (state.reports.some((entry) => (entry.target_type ?? 'fight') === targetType && String(entry.target_id ?? entry.fight_id ?? '') === targetId && entry.reporter_id === reporterId)) {
						send(response, 409, { code: '23505', message: 'duplicate key value violates unique constraint "fight_reports_target_reporter_unique"' });
						return;
					}
					const row: MockReport = {
						id: randomUUID(),
						fight_id: item.fight_id == null ? null : String(item.fight_id),
						target_type: targetType,
						target_id: targetId,
						target_label: String(item.target_label ?? ''),
						reporter_id: reporterId,
						reason: String(item.reason ?? 'autre'),
						reasons: Array.isArray(item.reasons) ? item.reasons.map(String) : [String(item.reason ?? 'autre')],
						message: String(item.message ?? ''),
						status: 'open',
						created_at: now,
						resolved_at: null
					};
					state.reports.push(row);
					send(response, 201, [row]);
					return;
				}
				if (table === 'moderator_users') {
					const item = input[0] ?? {};
					const userId = String(item.id ?? '');
					if (!userId) {
						send(response, 400, { code: '23502', message: 'id required' });
						return;
					}
					if (state.moderatorUsers.includes(userId)) {
						send(response, 409, { code: '23505', message: 'duplicate key value violates unique constraint' });
						return;
					}
					state.moderatorUsers.push(userId);
					send(response, 201, [{ id: userId, created_at: now }]);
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
				const removed = state.guideEntries.filter((entry) => matches(entry as unknown as Record<string, unknown>));
				state.guideEntries = state.guideEntries.filter((entry) => !matches(entry as unknown as Record<string, unknown>));
				const prefer = new Headers(request.headers).get('prefer') ?? '';
				if (prefer.includes('return=representation') || params.has('select')) send(response, 200, removed);
				else send(response, 204);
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
				const removed = state.timestamps.filter((marker) => matches(marker as unknown as Record<string, unknown>));
				state.timestamps = state.timestamps.filter((marker) => !matches(marker as unknown as Record<string, unknown>));
				const prefer = new Headers(request.headers).get('prefer') ?? '';
				if (prefer.includes('return=representation') || params.has('select')) send(response, 200, removed);
				else send(response, 204);
				return;
			}
			if (table === 'fight_screenshots') {
				const removed = state.screenshots.filter((shot) => matches(shot as unknown as Record<string, unknown>));
				state.screenshots = state.screenshots.filter((shot) => !matches(shot as unknown as Record<string, unknown>));
				const prefer = new Headers(request.headers).get('prefer') ?? '';
				if (prefer.includes('return=representation') || params.has('select')) send(response, 200, removed);
				else send(response, 204);
				return;
			}
			if (table === 'moderator_users') {
				const removedIds = state.moderatorUsers.filter((id) => params.get('id') === `eq.${id}`);
				state.moderatorUsers = state.moderatorUsers.filter((id) => !removedIds.includes(id));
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
		expireSessions: () => sessions.clear(),
		close: () =>
			new Promise<void>((resolve, reject) => {
				server.closeAllConnections?.();
				server.close((error) => (error ? reject(error) : resolve()));
			})
	};
}
