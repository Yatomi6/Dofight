import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { SCREENSHOT_BUCKET, SCREENSHOT_MIME_TYPES } from '#lib/community.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params }) => {
	const db = locals.supabase;
	if (!db || !z.uuid().safeParse(params.id).success) error(404, 'Capture introuvable.');
	const row = await db.from('fight_screenshots').select('storage_path').eq('id', params.id).maybeSingle();
	if (row.error) error(503, 'Lecture indisponible.');
	if (!row.data) error(404, 'Capture introuvable.');
	const { data, error: failure } = await db.storage.from(SCREENSHOT_BUCKET).download(row.data.storage_path);
	if (failure || !data || !SCREENSHOT_MIME_TYPES.some((type) => type === data.type)) error(404, 'Capture introuvable.');
	return new Response(data, { headers: { 'content-type': data.type, 'cache-control': 'private, no-store', 'content-security-policy': "default-src 'none'; sandbox" } });
};
