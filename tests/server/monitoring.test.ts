import { afterEach, describe, expect, it, vi } from 'vitest';
import { reportServerError, serverErrorMessage, serverErrorSummary } from '../../src/lib/server/monitoring.js';

function mockFetch(result: () => Promise<Response>) {
	return vi.fn(async (_url: string, _init?: RequestInit) => result());
}

function freshOptions(overrides: Record<string, unknown> = {}) {
	return {
		webhookUrl: 'https://webhook.test/api/webhooks/1/token',
		throttle: { lastAlertAt: 0 },
		now: () => new Date('2026-12-20T12:00:00.000Z'),
		...overrides
	};
}

describe('supervision des erreurs serveur', () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('classe les erreurs et ignore les statuts inférieurs à 500', () => {
		expect(serverErrorSummary('validation', { status: 400, message: 'Bad Request' })).toBeNull();
		expect(serverErrorSummary('framework', { status: 404, message: 'Not Found' })).toBeNull();
		expect(serverErrorSummary('app', { status: 403, message: 'Interdit' })).toBeNull();
		expect(serverErrorSummary('app', { status: 503, message: 'Base indisponible' })).toEqual({
			status: 503,
			detail: 'Base indisponible'
		});
		const unknown = new Error('boom');
		expect(serverErrorSummary('unknown', unknown)).toEqual({ status: 500, detail: unknown });
		expect(serverErrorSummary('unknown', { status: 200, message: 'x' })).toEqual({
			status: 500,
			detail: { status: 200, message: 'x' }
		});
	});

	it('journalise un JSON sans query et envoie une alerte webhook sans mentions', async () => {
		const log = vi.spyOn(console, 'error').mockImplementation(() => {});
		const fetchMock = mockFetch(async () => new Response(null, { status: 204 }));
		await reportServerError({ status: 500, method: 'get', path: '/combats', routeId: '/combats', error: new Error('boom @everyone') }, freshOptions({ fetchImpl: fetchMock as unknown as typeof fetch }) as never);
		expect(log).toHaveBeenCalledWith(
			JSON.stringify({
				source: 'dofight',
				level: 'error',
				timestamp: '2026-12-20T12:00:00.000Z',
				status: 500,
				method: 'GET',
				routeId: '/combats',
				message: 'Erreur serveur'
			})
		);
		expect(fetchMock).toHaveBeenCalledTimes(1);
		const [url, init] = fetchMock.mock.calls[0];
		expect(url).toBe('https://webhook.test/api/webhooks/1/token');
		expect(init?.method).toBe('POST');
		expect(init?.headers).toEqual({ 'content-type': 'application/json' });
		expect(JSON.parse(String(init?.body))).toEqual({
			content: '[Dofight] 500 GET /combats — Erreur serveur',
			allowed_mentions: { parse: [] }
		});
	});

	it('envoie une alerte texte compatible ntfy', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		const fetchMock = mockFetch(async () => new Response(null, { status: 200 }));
		await reportServerError({ status: 503, method: 'GET', path: '/combats', routeId: '/combats', error: new Error('base indisponible') }, freshOptions({ webhookUrl: 'https://ntfy.sh/dofight-alertes-test', fetchImpl: fetchMock as unknown as typeof fetch }) as never);
		const [, init] = fetchMock.mock.calls[0];
		expect(init?.headers).toEqual({ 'content-type': 'text/plain; charset=utf-8', Title: 'Dofight alerte serveur', Priority: 'high', Tags: 'warning' });
		expect(String(init?.body)).toBe('[Dofight] 503 GET /combats — Erreur serveur');
	});

	it('ignore les URL absentes ou non https', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		const fetchMock = mockFetch(async () => new Response(null, { status: 204 }));
		const input = { status: 503, method: 'GET', path: '/', routeId: null, error: new Error('base indisponible') };
		await reportServerError(input, { fetchImpl: fetchMock as unknown as typeof fetch, throttle: { lastAlertAt: 0 } });
		await reportServerError(
			input,
			freshOptions({
				webhookUrl: 'http://webhook.test/webhook',
				fetchImpl: fetchMock as unknown as typeof fetch
			}) as never
		);
		await reportServerError(input, freshOptions({ webhookUrl: '   ', fetchImpl: fetchMock as unknown as typeof fetch }) as never);
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it('tronque le message et ne lève pas si le webhook échoue', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const fetchMock = mockFetch(async () => {
			throw new Error('hors ligne');
		});
		await expect(reportServerError({ status: 500, method: 'POST', path: '/publier', routeId: '/publier', error: new Error('x'.repeat(900)) }, freshOptions({ fetchImpl: fetchMock as unknown as typeof fetch }) as never)).resolves.toBeUndefined();
		expect(serverErrorMessage(new Error('x'.repeat(900)))).toBe('Erreur serveur');
		const [, init] = fetchMock.mock.calls[0];
		expect(JSON.parse(String(init?.body)).content.length).toBeLessThanOrEqual(1900);
		expect(warn).toHaveBeenCalledWith('Alerte d’erreur non envoyée :', 'échec réseau');
	});

	it('signale une réponse webhook non 2xx sans lever', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const fetchMock = mockFetch(async () => new Response(null, { status: 429 }));
		await expect(reportServerError({ status: 500, method: 'GET', path: '/', routeId: null, error: new Error('boom') }, freshOptions({ fetchImpl: fetchMock as unknown as typeof fetch }) as never)).resolves.toBeUndefined();
		expect(warn).toHaveBeenCalledWith('Alerte d’erreur refusée :', 429);
	});

	it('limite les alertes à une par minute', async () => {
		const log = vi.spyOn(console, 'error').mockImplementation(() => {});
		const fetchMock = mockFetch(async () => new Response(null, { status: 204 }));
		const throttle = { lastAlertAt: 0 };
		let clock = new Date('2026-12-20T12:00:00.000Z').getTime();
		const options = () => ({
			webhookUrl: 'https://webhook.test/webhook',
			fetchImpl: fetchMock as unknown as typeof fetch,
			throttle,
			now: () => new Date(clock)
		});
		const input = {
			status: 503,
			method: 'GET',
			path: '/combats',
			routeId: '/combats',
			error: new Error('base indisponible')
		};
		await reportServerError(input, options());
		clock += 30_000;
		await reportServerError(input, options());
		clock += 31_000;
		await reportServerError(input, options());
		expect(log).toHaveBeenCalledTimes(3);
		expect(fetchMock).toHaveBeenCalledTimes(2);
	});
});

it('regroupe les incidents par opération sans exposer de paramètre ni masquer une panne distincte', async () => {
	const { incidentOperation } = await import('../../src/lib/server/monitoring.js');
	const search = new URLSearchParams('/deleteAccount&secret=valeur-privee');
	const log = vi.spyOn(console, 'error').mockImplementation(() => {});
	try {
		const hook = vi.fn(async (_url: unknown, _init: RequestInit) => new Response(null, { status: 204 }));
		for (const routeId of ['/compte', '/compte', '/publier']) {
			await reportServerError({ status: 503, method: 'POST', routeId, path: '/prive/valeur-privee', error: new Error('valeur-privee'), operation: incidentOperation(routeId, search, 503) }, { webhookUrl: 'https://test.invalid/', fetchImpl: hook as unknown as typeof fetch });
		}
		expect(hook).toHaveBeenCalledTimes(2);
		expect(JSON.stringify([log.mock.calls, hook.mock.calls])).not.toContain('valeur-privee');
		expect(incidentOperation('/publier', search, 429)).toBe('quota');
		expect(incidentOperation('/auth/callback', search, 401)).toBe('connexion');
	} finally {
		log.mockRestore();
	}
});
