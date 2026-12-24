import { describe, expect, it } from 'vitest';
import { consumeRateLimit, enforceFormRateLimit, enforceRateLimit, clearRateLimits, RATE_LIMITS } from '../../src/lib/server/rateLimit.js';

describe('limitation de débit des API publiques', () => {
	it('autorise jusqu’à la limite puis renvoie 429 avec Retry-After', async () => {
		clearRateLimits();
		let now = 1_000_000;
		expect(consumeRateLimit('test:1', 2, 60_000, now)).toEqual({ allowed: true, retryAfterSeconds: 0 });
		expect(consumeRateLimit('test:1', 2, 60_000, now)).toEqual({ allowed: true, retryAfterSeconds: 0 });
		expect(consumeRateLimit('test:1', 2, 60_000, now + 15_000)).toEqual({ allowed: false, retryAfterSeconds: 45 });
		now += 60_000;
		expect(consumeRateLimit('test:1', 2, 60_000, now)).toEqual({ allowed: true, retryAfterSeconds: 0 });
	});

	it('isole les compteurs par clé et construit une réponse 429 sans cache', async () => {
		clearRateLimits();
		const event = { getClientAddress: () => '203.0.113.5' };
		let last: Response | null = null;
		for (let index = 0; index <= 180; index += 1) last = await enforceRateLimit(event, 'search');
		expect(last?.status).toBe(429);
		expect(last?.headers.get('cache-control')).toBe('no-store');
		expect(Number(last?.headers.get('retry-after'))).toBeGreaterThan(0);
		expect(await enforceRateLimit({ getClientAddress: () => '203.0.113.5' }, 'detail')).toBeNull();
		expect(await enforceRateLimit({ getClientAddress: () => '203.0.113.6' }, 'search')).toBeNull();
		clearRateLimits();
	});

	it('limite les écritures et les tentatives de connexion avec une réponse texte 429', async () => {
		clearRateLimits();
		const event = { getClientAddress: () => '203.0.113.7' };
		let last: Response | null = null;
		for (let index = 0; index <= RATE_LIMITS.auth.limit; index += 1) last = await enforceFormRateLimit(event, 'auth');
		expect(last?.status).toBe(429);
		expect(last?.headers.get('content-type')).toContain('text/plain');
		expect(last?.headers.get('cache-control')).toBe('no-store');
		expect(Number(last?.headers.get('retry-after'))).toBeGreaterThan(0);
		expect(await last?.text()).toContain('Trop de requêtes');
		expect(await enforceFormRateLimit({ getClientAddress: () => '203.0.113.7' }, 'write')).toBeNull();
		expect(await enforceFormRateLimit({ getClientAddress: () => '203.0.113.8' }, 'auth')).toBeNull();
		expect(RATE_LIMITS.write.limit).toBeGreaterThan(RATE_LIMITS.auth.limit);
		clearRateLimits();
	});
});
