import { describe, expect, it } from 'vitest';
import { consumeRateLimit, enforceRateLimit, clearRateLimits } from '../../src/lib/server/rateLimit.js';

describe('limitation de débit des API publiques', () => {
	it('autorise jusqu’à la limite puis renvoie 429 avec Retry-After', () => {
		clearRateLimits();
		let now = 1_000_000;
		expect(consumeRateLimit('test:1', 2, 60_000, now)).toEqual({ allowed: true, retryAfterSeconds: 0 });
		expect(consumeRateLimit('test:1', 2, 60_000, now)).toEqual({ allowed: true, retryAfterSeconds: 0 });
		expect(consumeRateLimit('test:1', 2, 60_000, now + 15_000)).toEqual({ allowed: false, retryAfterSeconds: 45 });
		now += 60_000;
		expect(consumeRateLimit('test:1', 2, 60_000, now)).toEqual({ allowed: true, retryAfterSeconds: 0 });
	});

	it('isole les compteurs par clé et construit une réponse 429 sans cache', () => {
		clearRateLimits();
		const event = { getClientAddress: () => '203.0.113.5' };
		let last: Response | null = null;
		for (let index = 0; index <= 180; index += 1) last = enforceRateLimit(event, 'search');
		expect(last?.status).toBe(429);
		expect(last?.headers.get('cache-control')).toBe('no-store');
		expect(Number(last?.headers.get('retry-after'))).toBeGreaterThan(0);
		expect(enforceRateLimit({ getClientAddress: () => '203.0.113.5' }, 'detail')).toBeNull();
		expect(enforceRateLimit({ getClientAddress: () => '203.0.113.6' }, 'search')).toBeNull();
		clearRateLimits();
	});
});
