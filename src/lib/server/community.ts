import { error } from '@sveltejs/kit';
import { z } from 'zod';
import {
	SCREENSHOT_BUCKET, MAX_SCREENSHOTS_PER_FIGHT, MAX_SCREENSHOT_BYTES, screenshotExtensions, screenshotKinds,
	type FightScreenshot, type FightTimestamp, type ScreenshotKind
} from '../community.js';

type Supabase = NonNullable<App.Locals['supabase']>;

const screenshotSchema = z.object({
	id: z.string(),
	fight_id: z.string(),
	storage_path: z.string(),
	kind: z.enum(screenshotKinds),
	caption: z.string().default(''),
	created_at: z.string()
});

const timestampSchema = z.object({
	id: z.string(),
	fight_id: z.string(),
	author_id: z.string().nullable(),
	label: z.string(),
	seconds: z.coerce.number().int().min(0).max(86400),
	created_at: z.string()
});

export async function listFightScreenshots(supabase: App.Locals['supabase'], fightId: string): Promise<FightScreenshot[]> {
	if (!supabase) return [];
	const { data, error: failure } = await supabase.from('fight_screenshots')
		.select('id,fight_id,storage_path,kind,caption,created_at')
		.eq('fight_id', fightId).order('created_at', { ascending: true }).order('id', { ascending: true });
	if (failure) error(503, 'Les captures d’écran sont temporairement indisponibles.');
	return z.array(screenshotSchema).parse(data ?? []).map((row) => ({
		id: row.id,
		kind: row.kind,
		caption: row.caption,
		url: supabase.storage.from(SCREENSHOT_BUCKET).getPublicUrl(row.storage_path).data.publicUrl,
		created_at: row.created_at
	}));
}

export async function listFightTimestamps(supabase: App.Locals['supabase'], fightId: string): Promise<FightTimestamp[]> {
	if (!supabase) return [];
	const { data, error: failure } = await supabase.from('fight_timestamps')
		.select('id,fight_id,author_id,label,seconds,created_at')
		.eq('fight_id', fightId).order('seconds', { ascending: true }).order('created_at', { ascending: true });
	if (failure) error(503, 'Les temps forts sont temporairement indisponibles.');
	const rows = z.array(timestampSchema).parse(data ?? []);
	const authorIds = [...new Set(rows.map((row) => row.author_id).filter((id): id is string => Boolean(id)))];
	const names = new Map<string, string>();
	if (authorIds.length) {
		const { data: profiles } = await supabase.from('profiles').select('id,display_name').in('id', authorIds);
		for (const profile of profiles ?? []) {
			if (profile.id && profile.display_name) names.set(String(profile.id), String(profile.display_name));
		}
	}
	return rows.map((row) => ({ ...row, author_name: row.author_id ? names.get(row.author_id) ?? null : null }));
}

export async function getFavoriteState(supabase: App.Locals['supabase'], fightId: string, userId: string | null): Promise<{ count: number; favorited: boolean }> {
	if (!supabase) return { count: 0, favorited: false };
	const [countResult, ownResult] = await Promise.all([
		supabase.rpc('get_fight_favorite_count', { p_fight_id: fightId }),
		userId
			? supabase.from('fight_favorites').select('fight_id').eq('user_id', userId).eq('fight_id', fightId).maybeSingle()
			: Promise.resolve({ data: null, error: null })
	]);
	if (countResult.error) error(503, 'Les favoris sont temporairement indisponibles.');
	if (ownResult.error) error(503, 'Les favoris sont temporairement indisponibles.');
	const count = z.coerce.number().int().nonnegative().catch(0).parse(countResult.data);
	return { count, favorited: Boolean(userId && ownResult.data) };
}

export async function listUserFavoriteRows(supabase: Supabase, userId: string) {
	const { data, error: failure } = await supabase.from('fight_favorites')
		.select('fight_id,created_at').eq('user_id', userId)
		.order('created_at', { ascending: false }).limit(200);
	if (failure) error(503, 'Tes favoris sont temporairement indisponibles.');
	return z.array(z.object({ fight_id: z.string(), created_at: z.string() })).parse(data ?? []);
}

export type ScreenshotUpload = { file: File; kind: ScreenshotKind; caption: string };

function hasImageSignature(bytes: Uint8Array, type: string) {
	if (type === 'image/png') return bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
	if (type === 'image/jpeg') return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
	if (type === 'image/webp') {
		const riff = String.fromCharCode(...bytes.slice(0, 4));
		const webp = String.fromCharCode(...bytes.slice(8, 12));
		return bytes.length >= 12 && riff === 'RIFF' && webp === 'WEBP';
	}
	return false;
}

export async function uploadFightScreenshots(supabase: Supabase, fightId: string, userId: string, uploads: readonly ScreenshotUpload[]) {
	if (uploads.length > MAX_SCREENSHOTS_PER_FIGHT) {
		return { uploaded: [] as string[], error: `Limite de ${MAX_SCREENSHOTS_PER_FIGHT} captures par combat.` };
	}
	const uploaded: string[] = [];
	const cleanup = async (paths: string[]) => {
		if (paths.length) await supabase.storage.from(SCREENSHOT_BUCKET).remove(paths).catch(() => undefined);
	};
	for (const upload of uploads) {
		const file = upload.file;
		const extension = screenshotExtensions[file.type as keyof typeof screenshotExtensions];
		if (!extension || !upload.kind || !screenshotKinds.includes(upload.kind)) {
			await cleanup(uploaded);
			return { uploaded: [], error: 'Les captures doivent être des images PNG, JPEG ou WebP.' };
		}
		if (file.size <= 0 || file.size > MAX_SCREENSHOT_BYTES) {
			await cleanup(uploaded);
			return { uploaded: [], error: 'Chaque capture doit faire moins de 5 Mo.' };
		}
		const caption = upload.caption.trim();
		if (caption.length > 200) {
			await cleanup(uploaded);
			return { uploaded: [], error: 'La légende d’une capture est limitée à 200 caractères.' };
		}
		const bytes = new Uint8Array(await file.arrayBuffer());
		if (bytes.byteLength > MAX_SCREENSHOT_BYTES || !hasImageSignature(bytes, file.type)) {
			await cleanup(uploaded);
			return { uploaded: [], error: 'Le fichier envoyé n’est pas une image valide.' };
		}
		const path = `${userId}/${fightId}/${crypto.randomUUID()}.${extension}`;
		const { error: uploadError } = await supabase.storage.from(SCREENSHOT_BUCKET)
			.upload(path, bytes, { contentType: file.type, upsert: false });
		if (uploadError) {
			await cleanup(uploaded);
			return { uploaded: [], error: 'Impossible d’envoyer une capture. Réessaie plus tard.' };
		}
		uploaded.push(path);
		const { error: insertError } = await supabase.from('fight_screenshots').insert({
			fight_id: fightId,
			storage_path: path,
			kind: upload.kind,
			caption
		});
		if (insertError) {
			await cleanup(uploaded);
			return { uploaded: [], error: 'Impossible d’enregistrer une capture. Réessaie plus tard.' };
		}
	}
	return { uploaded, error: '' };
}

export async function removeFightScreenshotRows(supabase: Supabase, fightId: string, ids: readonly string[]) {
	if (!ids.length) return { error: '' };
	const { data, error: fetchError } = await supabase.from('fight_screenshots')
		.select('id,storage_path').eq('fight_id', fightId).in('id', [...ids]);
	if (fetchError) return { error: 'Impossible de supprimer les captures sélectionnées.' };
	const paths = (data ?? []).map((row) => String(row.storage_path));
	const { error: deleteError } = await supabase.from('fight_screenshots').delete().eq('fight_id', fightId).in('id', [...ids]);
	if (deleteError) return { error: 'Impossible de supprimer les captures sélectionnées.' };
	if (paths.length) await supabase.storage.from(SCREENSHOT_BUCKET).remove(paths).catch(() => undefined);
	return { error: '' };
}

export async function removeFightStorageFiles(supabase: Supabase, fightIds: readonly string[]) {
	if (!fightIds.length) return;
	const { data } = await supabase.from('fight_screenshots').select('storage_path').in('fight_id', [...fightIds]);
	const paths = (data ?? []).map((row) => String(row.storage_path)).filter(Boolean);
	if (paths.length) await supabase.storage.from(SCREENSHOT_BUCKET).remove(paths).catch(() => undefined);
}
