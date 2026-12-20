import { json, type RequestEvent } from '@sveltejs/kit';

// Limitation de débit applicative, en mémoire et par instance serverless (meilleur effort).
export const RATE_LIMITS = {
	search: { limit: 180, windowMs: 60_000 },
	detail: { limit: 120, windowMs: 60_000 },
	catalogue: { limit: 120, windowMs: 60_000 }
} as const;

export type RateLimitBucket = keyof typeof RATE_LIMITS;
type RateLimitEntry = { count: number; resetAt: number };
const entries = new Map<string, RateLimitEntry>();
const MAX_ENTRIES = 5000;

export function consumeRateLimit(key: string, limit: number, windowMs: number, now = Date.now()): { allowed: boolean; retryAfterSeconds: number } {
	const current = entries.get(key);
	if (!current || current.resetAt <= now) {
		if (entries.size >= MAX_ENTRIES) {
			for (const [entryKey, entry] of entries) {
				if (entry.resetAt <= now) entries.delete(entryKey);
			}
			if (entries.size >= MAX_ENTRIES) entries.clear();
		}
		entries.set(key, { count: 1, resetAt: now + windowMs });
		return { allowed: true, retryAfterSeconds: 0 };
	}
	if (current.count >= limit) {
		return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)) };
	}
	current.count += 1;
	return { allowed: true, retryAfterSeconds: 0 };
}

export function clearRateLimits() {
	entries.clear();
}

export function enforceRateLimit(event: Pick<RequestEvent, 'getClientAddress'>, bucket: RateLimitBucket): Response | null {
	const { limit, windowMs } = RATE_LIMITS[bucket];
	let address = 'inconnu';
	try {
		address = event.getClientAddress();
	} catch {
		// Adresse indisponible selon l’adaptateur : le compteur reste partagé par instance.
	}
	const result = consumeRateLimit(`${bucket}:${address}`, limit, windowMs);
	if (result.allowed) return null;
	return json({ error: 'Trop de requêtes. Réessaie dans un instant.' }, { status: 429, headers: { 'retry-after': String(result.retryAfterSeconds), 'cache-control': 'no-store' } });
}
