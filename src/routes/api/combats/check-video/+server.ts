import { json } from '@sveltejs/kit';
import { z } from 'zod';
import { findFightByVideoUrl } from '#lib/server/catalogue.js';
import { enforceRateLimit } from '#lib/server/rateLimit.js';
import type { RequestHandler } from './$types';

const paramsSchema = z.object({
	url: z
		.string()
		.trim()
		.min(1)
		.max(500)
		.refine((value) => /^https?:\/\//i.test(value)),
	exclude: z
		.string()
		.regex(/^[a-z0-9-]{1,100}$/)
		.optional()
});

export const GET: RequestHandler = async (event) => {
	const limited = await enforceRateLimit(event, 'detail');
	if (limited) return limited;
	const { locals, url } = event;
	const parsed = paramsSchema.safeParse({
		url: url.searchParams.get('url') ?? '',
		exclude: url.searchParams.get('exclude') ?? undefined
	});
	if (!parsed.success) return json({ error: 'Lien vidéo invalide.' }, { status: 400 });
	const fight = await findFightByVideoUrl(locals.supabase, parsed.data.url, parsed.data.exclude ?? '');
	return json({ duplicate: Boolean(fight), fight }, { headers: { 'cache-control': 'private, no-store' } });
};
