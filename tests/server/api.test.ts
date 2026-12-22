import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET as catalogueGet } from '../../src/routes/api/catalogue/+server.js';
import { GET as combatsGet } from '../../src/routes/api/combats/+server.js';
import { GET as checkVideoGet } from '../../src/routes/api/combats/check-video/+server.js';
import { GET as searchGet } from '../../src/routes/api/combats/search/+server.js';
import { GET as suggestionsGet } from '../../src/routes/api/combats/suggestions/+server.js';
import { GET as dungeonsGet } from '../../src/routes/api/dungeons/+server.js';
import { GET as dungeonDetailGet } from '../../src/routes/api/dungeons/[id]/+server.js';
import { GET as healthGet } from '../../src/routes/api/health/+server.js';
import { GET as videoStatusGet } from '../../src/routes/api/combats/video-status/+server.js';
import { clearRateLimits } from '../../src/lib/server/rateLimit.js';
import { createSupabaseMock } from './testSupabase.js';

const listClassesMock = vi.fn();
const searchDungeonsMock = vi.fn();
const getDungeonDetailsMock = vi.fn();
const listFightsPageMock = vi.fn();
const listFightSuggestionsMock = vi.fn();
const findFightByVideoUrlMock = vi.fn();
const parseLibraryFiltersMock = vi.fn();
const sanitizeLibraryFiltersMock = vi.fn();
const parsePageParamMock = vi.fn();
const achievementImagesByNameMock = vi.fn();

vi.mock('#lib/server/catalogue.js', async (importOriginal) => {
	const actual = await importOriginal<typeof import('../../src/lib/server/catalogue.js')>();
	return {
		...actual,
		listClasses: (...args: unknown[]) => listClassesMock(...args),
		searchDungeons: (...args: unknown[]) => searchDungeonsMock(...args),
		getDungeonDetails: (...args: unknown[]) => getDungeonDetailsMock(...args),
		listFightsPage: (...args: unknown[]) => listFightsPageMock(...args),
		listFightSuggestions: (...args: unknown[]) => listFightSuggestionsMock(...args),
		findFightByVideoUrl: (...args: unknown[]) => findFightByVideoUrlMock(...args),
		parseLibraryFilters: (...args: unknown[]) => parseLibraryFiltersMock(...args),
		sanitizeLibraryFilters: (...args: unknown[]) => sanitizeLibraryFiltersMock(...args),
		parsePageParam: (...args: unknown[]) => parsePageParamMock(...args),
		achievementImagesByName: (...args: unknown[]) => achievementImagesByNameMock(...args)
	};
});

type Handler = (event: unknown) => Promise<Response> | Response;

function event(path: string, init: { params?: Record<string, string>; supabase?: unknown; ip?: string } = {}) {
	const url = new URL(`http://127.0.0.1${path}`);
	return {
		url,
		params: init.params ?? {},
		locals: { supabase: init.supabase ?? null },
		getClientAddress: () => init.ip ?? '127.0.0.1',
		request: new Request(url)
	} as never;
}

async function json(response: Response) {
	return { status: response.status, body: await response.json(), headers: response.headers };
}

beforeEach(() => {
	clearRateLimits();
	listClassesMock.mockReset().mockResolvedValue([{ id: 'cra', name: 'Crâ', image: null }]);
	searchDungeonsMock.mockReset().mockResolvedValue({ dungeons: [{ id: 'donjon-1', title: 'Donjon 1', level: 200, bosses: [] }], total: 1 });
	getDungeonDetailsMock.mockReset().mockResolvedValue({ encounter: { id: 'donjon-1', title: 'Donjon 1', kind: 'Donjon', level: 200 }, bosses: [], achievements: [{ id: 'succes-1', encounter_id: 'donjon-1', name: 'Succès 1', image: 'https://cdn.example.test/s.png' }] });
	listFightsPageMock.mockReset().mockResolvedValue({ fights: [{ id: 'combat-1' }], total: 21, page: 1 });
	listFightSuggestionsMock.mockReset().mockResolvedValue({ suggestions: [{ id: 'combat-1' }], total: 1 });
	findFightByVideoUrlMock.mockReset().mockResolvedValue(null);
	parseLibraryFiltersMock.mockReset().mockReturnValue({ donjon: '', classes: [] });
	sanitizeLibraryFiltersMock.mockReset();
	parsePageParamMock.mockReset().mockReturnValue(1);
	achievementImagesByNameMock.mockReset().mockReturnValue({ 'Succès 1': 'https://cdn.example.test/s.png' });
});

describe('routes API publiques', () => {
	it('GET /api/catalogue valide les paramètres, met en cache et limite le débit', async () => {
		const ok = await json(await (catalogueGet as Handler)(event('/api/catalogue?q= grange &limit=5&offset=10')));
		expect(ok.status).toBe(200);
		expect(ok.body).toEqual({ classes: [{ id: 'cra', name: 'Crâ', image: null }], dungeons: [{ id: 'donjon-1', title: 'Donjon 1', level: 200, bosses: [] }], total: 1, limit: 5, offset: 10 });
		expect(ok.headers.get('cache-control')).toContain('s-maxage=300');
		expect(searchDungeonsMock).toHaveBeenCalledWith(null, 'grange', 5, 10);
		const invalid = await json(await (catalogueGet as Handler)(event('/api/catalogue?limit=0')));
		expect(invalid.status).toBe(400);
		expect(invalid.body).toEqual({ error: 'Paramètres invalides.' });
		expect(listClassesMock).toHaveBeenCalledTimes(1);
	});

	it('GET /api/dungeons et /api/dungeons/[id] valident, mettent en cache et renvoient 404', async () => {
		const list = await json(await (dungeonsGet as Handler)(event('/api/dungeons?q=cave')));
		expect(list.status).toBe(200);
		expect(list.body).toEqual({ dungeons: [{ id: 'donjon-1', title: 'Donjon 1', level: 200, bosses: [] }], total: 1 });
		expect(searchDungeonsMock).toHaveBeenCalledWith(null, 'cave', 20, 0);
		const ignoredParams = await json(await (dungeonsGet as Handler)(event('/api/dungeons?slop=1')));
		expect(ignoredParams.body).toEqual({ dungeons: [{ id: 'donjon-1', title: 'Donjon 1', level: 200, bosses: [] }], total: 1 });
		expect((await json(await (dungeonsGet as Handler)(event('/api/dungeons?limit=999')))).status).toBe(400);

		const detail = await json(await (dungeonDetailGet as Handler)(event('/api/dungeons/donjon-1', { params: { id: 'donjon-1' } })));
		expect(detail.status).toBe(200);
		expect(detail.body.encounter.id).toBe('donjon-1');
		expect(detail.headers.get('cache-control')).toContain('s-maxage=300');
		const badId = await json(await (dungeonDetailGet as Handler)(event('/api/dungeons/Bad_ID', { params: { id: 'Bad_ID' } })));
		expect(badId.status).toBe(404);
		expect(badId.body).toEqual({ error: 'Donjon introuvable.' });
		getDungeonDetailsMock.mockResolvedValueOnce(undefined);
		const missing = await json(await (dungeonDetailGet as Handler)(event('/api/dungeons/inconnu', { params: { id: 'inconnu' } })));
		expect(missing.status).toBe(404);
		expect(getDungeonDetailsMock).toHaveBeenLastCalledWith(null, 'inconnu');
	});

	it('GET /api/combats refuse les types inconnus, borne la limite et résout le donjon', async () => {
		parseLibraryFiltersMock.mockReturnValue({ donjon: 'donjon-1', classes: [] });
		parsePageParamMock.mockReturnValue(2);
		const ok = await json(await (combatsGet as Handler)(event('/api/combats?kind=Donjon&donjon=donjon-1&limit=500')));
		expect(ok.status).toBe(200);
		expect(ok.body).toEqual({ fights: [{ id: 'combat-1' }], total: 21, page: 1, limit: 50 });
		expect(listFightsPageMock).toHaveBeenCalledWith(null, { donjon: 'donjon-1', classes: [] }, 2, 50);
		expect(getDungeonDetailsMock).toHaveBeenCalledWith(null, 'donjon-1');
		expect(sanitizeLibraryFiltersMock).toHaveBeenCalledWith({ donjon: 'donjon-1', classes: [] }, ['Succès 1']);
		const unknownKind = await json(await (combatsGet as Handler)(event('/api/combats?kind=Défi')));
		expect(unknownKind.body).toEqual({ fights: [], total: 0, page: 1, limit: 20 });
		expect(listFightsPageMock).toHaveBeenCalledTimes(1);
		const invalidLimit = await json(await (combatsGet as Handler)(event('/api/combats?limit=0')));
		expect(invalidLimit.body.limit).toBe(20);
		getDungeonDetailsMock.mockResolvedValueOnce(undefined);
		parseLibraryFiltersMock.mockReturnValue({ donjon: 'inconnu', classes: [] });
		await combatsGet(event('/api/combats?donjon=inconnu') as never);
		expect(sanitizeLibraryFiltersMock).toHaveBeenLastCalledWith({ donjon: '', classes: [] }, []);
		parseLibraryFiltersMock.mockReturnValue({ donjon: 'donjon-1', classes: [] });
		getDungeonDetailsMock.mockResolvedValue({ encounter: { id: 'donjon-1', title: 'Donjon 1', kind: 'Donjon', level: 200 }, bosses: [], achievements: [] });
		await combatsGet(event('/api/combats?donjon=donjon-1') as never);
		expect(sanitizeLibraryFiltersMock).toHaveBeenLastCalledWith({ donjon: 'donjon-1', classes: [] }, []);
	});

	it('GET /api/combats/search assemble combats, suggestions, donjon et images de succès', async () => {
		parseLibraryFiltersMock.mockReturnValue({ donjon: 'donjon-1', classes: [] });
		parsePageParamMock.mockReturnValue(3);
		listFightsPageMock.mockResolvedValueOnce({ fights: [{ id: 'combat-1' }], total: 21, page: 3 });
		const response = await json(await (searchGet as Handler)(event('/api/combats/search?page=3&donjon=donjon-1')));
		expect(response.status).toBe(200);
		expect(response.body).toMatchObject({
			fights: [{ id: 'combat-1' }],
			total: 21,
			page: 2,
			totalPages: 2,
			limit: 20,
			suggestions: [{ id: 'combat-1' }],
			suggestionTotal: 1,
			selectedDungeon: { id: 'donjon-1', title: 'Donjon 1' },
			dungeonAchievements: ['Succès 1'],
			dungeonAchievementImages: { 'Succès 1': 'https://cdn.example.test/s.png' },
			filters: { donjon: 'donjon-1', classes: [] }
		});
		expect(listFightsPageMock).toHaveBeenCalledWith(null, { donjon: 'donjon-1', classes: [] }, 3);
		expect(listFightSuggestionsMock).toHaveBeenCalledWith(null, { donjon: 'donjon-1', classes: [] });
		expect(achievementImagesByNameMock).toHaveBeenCalledWith([{ id: 'succes-1', encounter_id: 'donjon-1', name: 'Succès 1', image: 'https://cdn.example.test/s.png' }]);
		getDungeonDetailsMock.mockResolvedValueOnce(undefined);
		parseLibraryFiltersMock.mockReturnValue({ donjon: 'inconnu', classes: [] });
		listFightsPageMock.mockResolvedValueOnce({ fights: [], total: 0, page: 1 });
		const withoutDungeon = await json(await (searchGet as Handler)(event('/api/combats/search?donjon=inconnu')));
		expect(withoutDungeon.body).toMatchObject({ selectedDungeon: null, dungeonAchievements: [], totalPages: 1, page: 1 });
		parseLibraryFiltersMock.mockReturnValue({ donjon: '', classes: [] });
		await searchGet(event('/api/combats/search') as never);
		expect(sanitizeLibraryFiltersMock).toHaveBeenLastCalledWith({ donjon: '', classes: [] }, []);
	});

	it('GET /api/combats/suggestions retourne les suggestions filtrées et met en cache', async () => {
		parseLibraryFiltersMock.mockReturnValue({ donjon: 'donjon-1', classes: ['cra'] });
		const response = await json(await (suggestionsGet as Handler)(event('/api/combats/suggestions?donjon=donjon-1&member=cra')));
		expect(response.status).toBe(200);
		expect(response.body).toEqual({ suggestions: [{ id: 'combat-1' }], total: 1 });
		expect(response.headers.get('cache-control')).toContain('s-maxage=30');
		expect(sanitizeLibraryFiltersMock).toHaveBeenCalledWith({ donjon: 'donjon-1', classes: ['cra'] }, ['Succès 1']);
		expect(listFightSuggestionsMock).toHaveBeenCalledWith(null, { donjon: 'donjon-1', classes: ['cra'] });
		getDungeonDetailsMock.mockResolvedValueOnce(undefined);
		parseLibraryFiltersMock.mockReturnValue({ donjon: 'inconnu', classes: [] });
		await suggestionsGet(event('/api/combats/suggestions?donjon=inconnu') as never);
		expect(sanitizeLibraryFiltersMock).toHaveBeenLastCalledWith({ donjon: '', classes: [] }, []);
		parseLibraryFiltersMock.mockReturnValue({ donjon: '', classes: [] });
		await suggestionsGet(event('/api/combats/suggestions') as never);
		expect(sanitizeLibraryFiltersMock).toHaveBeenLastCalledWith({ donjon: '', classes: [] }, []);
	});

	it('GET /api/combats/check-video valide l’URL, transmet l’exclusion et signale les doublons', async () => {
		const free = await json(await (checkVideoGet as Handler)(event('/api/combats/check-video?url=https%3A%2F%2Fyoutu.be%2Fabc&exclude=combat-1')));
		expect(free.status).toBe(200);
		expect(free.body).toEqual({ duplicate: false, fight: null });
		expect(free.headers.get('cache-control')).toBe('private, no-store');
		expect(findFightByVideoUrlMock).toHaveBeenCalledWith(null, 'https://youtu.be/abc', 'combat-1');
		findFightByVideoUrlMock.mockResolvedValueOnce({ id: 'combat-2', title: 'Autre combat' });
		const duplicate = await json(await (checkVideoGet as Handler)(event('/api/combats/check-video?url=http%3A%2F%2Fexample.test%2Fv')));
		expect(duplicate.body).toEqual({ duplicate: true, fight: { id: 'combat-2', title: 'Autre combat' } });
		expect(findFightByVideoUrlMock).toHaveBeenLastCalledWith(null, 'http://example.test/v', '');
		const invalid = await json(await (checkVideoGet as Handler)(event('/api/combats/check-video?url=javascript%3Aalert(1)')));
		expect(invalid.status).toBe(400);
		expect(invalid.body).toEqual({ error: 'Lien vidéo invalide.' });
		const badExclude = await json(await (checkVideoGet as Handler)(event('/api/combats/check-video?url=https%3A%2F%2Fexample.test%2Fv&exclude=Bad%20Id')));
		expect(badExclude.status).toBe(400);
		expect(findFightByVideoUrlMock).toHaveBeenCalledTimes(2);
	});

	it('GET /api/health indique l’état de la base et répond 503 en cas de panne', async () => {
		const disabled = await json(await (healthGet as Handler)(event('/api/health')));
		expect(disabled.status).toBe(200);
		expect(disabled.body).toMatchObject({ ok: true, database: 'disabled' });
		expect(disabled.headers.get('cache-control')).toBe('no-store');
		const okMock = createSupabaseMock({ rpc: () => ({ data: true, error: null }), table: () => ({ data: [{ id: 'cra' }], error: null }) });
		const ok = await json(await (healthGet as Handler)(event('/api/health', { supabase: okMock.supabase })));
		expect(ok.status).toBe(200);
		expect(ok.body.database).toBe('ok');
		expect(okMock.queries[0].table).toBe('classes');
		const failureMock = createSupabaseMock({ table: () => ({ data: null, error: { message: 'boom' } }) });
		const failure = await json(await (healthGet as Handler)(event('/api/health', { supabase: failureMock.supabase })));
		expect(failure.status).toBe(503);
		expect(failure.body).toMatchObject({ ok: false, database: 'error' });
		expect(typeof failure.body.timestamp).toBe('string');
	});

	it('GET /api/combats/video-status vérifie YouTube et Dailymotion via oEmbed, avec cache et erreurs tolérées', async () => {
		const fetchMock = vi.fn(async () => new Response('{}', { status: 200 }));
		vi.stubGlobal('fetch', fetchMock);
		try {
			const youtube = await json(await (videoStatusGet as Handler)(event('/api/combats/video-status?url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3Dabc12345xyz')));
			expect(youtube.status).toBe(200);
			expect(youtube.body).toMatchObject({ provider: 'youtube', id: 'abc12345xyz', available: true });
			expect(String(fetchMock.mock.calls[0]?.[0])).toContain('youtube.com/oembed');
			expect(youtube.headers.get('cache-control')).toBe('private, no-store');
			await (videoStatusGet as Handler)(event('/api/combats/video-status?url=https%3A%2F%2Fyoutu.be%2Fabc12345xyz'));
			expect(fetchMock).toHaveBeenCalledTimes(1);

			fetchMock.mockResolvedValueOnce(new Response('', { status: 404 }));
			const unavailable = await json(await (videoStatusGet as Handler)(event('/api/combats/video-status?url=https%3A%2F%2Fwww.dailymotion.com%2Fvideo%2Fx7abcd')));
			expect(unavailable.body).toMatchObject({ provider: 'dailymotion', available: false });
			expect(String(fetchMock.mock.calls[1]?.[0])).toContain('dailymotion.com/services/oembed');

			fetchMock.mockRejectedValueOnce(new Error('timeout'));
			const unknown = await json(await (videoStatusGet as Handler)(event('/api/combats/video-status?url=https%3A%2F%2Fwww.youtube.com%2Fshorts%2Fshort12345')));
			expect(unknown.body).toMatchObject({ provider: 'youtube', available: null });

			const invalid = await json(await (videoStatusGet as Handler)(event('/api/combats/video-status?url=javascript%3Aalert(1)')));
			expect(invalid.status).toBe(400);
			const direct = await json(await (videoStatusGet as Handler)(event('/api/combats/video-status?url=https%3A%2F%2Fexemple.test%2Fvideo.mp4')));
			expect(direct.status).toBe(400);
			expect(direct.body.message).toContain('YouTube et Dailymotion');
			const missing = await json(await (videoStatusGet as Handler)(event('/api/combats/video-status')));
			expect(missing.status).toBe(400);
		} finally {
			vi.unstubAllGlobals();
		}
	});

	it('GET /api/combats/video-status limite le débit par adresse et renvoie 429', async () => {
		const fetchMock = vi.fn(async () => new Response('', { status: 404 }));
		vi.stubGlobal('fetch', fetchMock);
		try {
			let last: Response | null = null;
			for (let index = 0; index < 121; index += 1) last = await (videoStatusGet as Handler)(event(`/api/combats/video-status?url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3Dlimite${index}`, { ip: '203.0.113.88' }));
			expect(last?.status).toBe(429);
			expect(last?.headers.get('retry-after')).toBeTruthy();
			expect(fetchMock).toHaveBeenCalledTimes(120);
		} finally {
			vi.unstubAllGlobals();
		}
	});

	it('retourne 429 avec Retry-After quand une route dépasse sa limite de débit', async () => {
		let last: Response | null = null;
		for (let index = 0; index < 121; index += 1) last = await (catalogueGet as Handler)(event('/api/catalogue?limit=1', { ip: '203.0.113.9' }));
		expect(last?.status).toBe(429);
		expect(last?.headers.get('retry-after')).toBeTruthy();
		expect(last?.headers.get('cache-control')).toBe('no-store');
		expect(searchDungeonsMock).toHaveBeenCalledTimes(120);
	});
});
