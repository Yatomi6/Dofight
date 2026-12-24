import { json } from '@sveltejs/kit';
import { videoSource } from '#lib/catalogue.js';
import { enforceRateLimit } from '#lib/server/rateLimit.js';
import type { RequestHandler } from './$types';

type CachedStatus = { expiresAt: number; available: boolean | null };

const CACHE_TTL_MS = 5 * 60 * 1000;
const CHECK_TIMEOUT_MS = 4000;
const statusCache = new Map<string, CachedStatus>();

function cacheStatus(key: string, available: boolean | null) {
	if (statusCache.size > 200) statusCache.clear();
	statusCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, available });
}

async function checkOEmbed(provider: 'youtube' | 'dailymotion', id: string): Promise<boolean | null> {
	const oembed = provider === 'youtube' ? `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}` : `https://www.dailymotion.com/services/oembed?format=json&url=${encodeURIComponent(`https://www.dailymotion.com/video/${id}`)}`;
	try {
		const response = await fetch(oembed, {
			headers: { accept: 'application/json', 'user-agent': 'Dofight-video-status-check' },
			signal: AbortSignal.timeout(CHECK_TIMEOUT_MS)
		});
		if (response.ok) return true;
		if (response.status === 400 || response.status === 401 || response.status === 403 || response.status === 404) return false;
		return null;
	} catch {
		return null;
	}
}

const NO_STORE = { 'cache-control': 'private, no-store' };

export const GET: RequestHandler = async (event) => {
	const limited = await enforceRateLimit(event, 'catalogue');
	if (limited) return limited;
	const { url } = event;
	const rawUrl = url.searchParams.get('url') ?? '';
	if (!rawUrl || rawUrl.length > 500) return json({ message: 'URL vidéo invalide.' }, { status: 400, headers: NO_STORE });
	const source = videoSource(rawUrl);
	if (!source || (source.provider !== 'youtube' && source.provider !== 'dailymotion')) {
		return json({ message: 'Seules les vidéos YouTube et Dailymotion peuvent être vérifiées.' }, { status: 400, headers: NO_STORE });
	}
	const key = `${source.provider}:${source.id}`;
	const cached = statusCache.get(key);
	if (cached && cached.expiresAt > Date.now()) {
		return json({ provider: source.provider, id: source.id, available: cached.available, cached: true }, { headers: NO_STORE });
	}
	const available = await checkOEmbed(source.provider, source.id);
	cacheStatus(key, available);
	return json({ provider: source.provider, id: source.id, available, cached: false }, { headers: NO_STORE });
};
