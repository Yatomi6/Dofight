import { json, type RequestEvent } from '@sveltejs/kit';

// Limitation de débit applicative : stockage partagé Supabase avec repli mémoire par instance.
export const RATE_LIMITS = {
	search: { limit: 180, windowMs: 60_000 },
	detail: { limit: 120, windowMs: 60_000 },
	catalogue: { limit: 120, windowMs: 60_000 },
	// Toutes les écritures (actions de formulaire, API) et les tentatives de connexion.
	write: { limit: 240, windowMs: 60_000 },
	auth: { limit: 30, windowMs: 5 * 60_000 }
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

type RateLimitEvent = Pick<RequestEvent, 'getClientAddress'> & { locals?: { supabase?: App.Locals['supabase'] } };

function clientAddress(event: Pick<RequestEvent, 'getClientAddress'>): string {
	try {
		return event.getClientAddress();
	} catch {
		// Adresse indisponible selon l’adaptateur : le compteur reste partagé par instance.
		return 'inconnu';
	}
}

async function consumeEventLimit(event: RateLimitEvent, bucket: RateLimitBucket): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
	const { limit, windowMs } = RATE_LIMITS[bucket];
	const key = `${bucket}:${clientAddress(event)}`;
	const supabase = event.locals?.supabase;
	if (supabase) {
		try {
			const { data, error } = await supabase.rpc('consume_rate_limit', {
				p_key: key,
				p_limit: limit,
				p_window_seconds: Math.max(1, Math.ceil(windowMs / 1000))
			});
			const row = Array.isArray(data) ? data[0] : data;
			if (!error && row && typeof row === 'object' && 'allowed' in row) {
				return { allowed: Boolean(row.allowed), retryAfterSeconds: Number(row.retry_after) || 0 };
			}
		} catch {
			// Repli mémoire local si le stockage partagé est indisponible.
		}
	}
	return consumeRateLimit(key, limit, windowMs);
}

export async function enforceRateLimit(event: RateLimitEvent, bucket: RateLimitBucket): Promise<Response | null> {
	const result = await consumeEventLimit(event, bucket);
	if (result.allowed) return null;
	return json({ error: 'Trop de requêtes. Réessaie dans un instant.' }, { status: 429, headers: { 'retry-after': String(result.retryAfterSeconds), 'cache-control': 'no-store' } });
}

// Utilisé par hooks.server.ts pour les formulaires et actions serveur (réponse texte lisible).
export async function enforceFormRateLimit(event: RateLimitEvent, bucket: RateLimitBucket): Promise<Response | null> {
	const result = await consumeEventLimit(event, bucket);
	if (result.allowed) return null;
	return new Response('Trop de requêtes. Réessaie dans un instant.', {
		status: 429,
		headers: {
			'content-type': 'text/plain; charset=utf-8',
			'retry-after': String(result.retryAfterSeconds),
			'cache-control': 'no-store'
		}
	});
}
