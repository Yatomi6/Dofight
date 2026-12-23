import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { isPublicFightKind } from '../catalogue.js';
import { SCREENSHOT_BUCKET, MAX_SCREENSHOTS_PER_FIGHT, MAX_SCREENSHOT_BYTES, screenshotExtensions, screenshotKinds, timestampStatuses, type FightScreenshot, type FightTimestamp, type ScreenshotKind } from '../community.js';
import { writeBlockMessageFromError } from './siteSettings.js';

type Supabase = NonNullable<App.Locals['supabase']>;

const screenshotSchema = z.object({
	id: z.string(),
	fight_id: z.string(),
	storage_path: z.string(),
	kind: z.enum(screenshotKinds),
	caption: z.string().default(''),
	position: z.coerce.number().int().min(0).default(0),
	created_at: z.string()
});

const timestampSchema = z.object({
	id: z.string(),
	fight_id: z.string(),
	author_id: z.string().nullable(),
	title: z.string(),
	label: z.string(),
	seconds: z.coerce.number().int().min(0).max(86400),
	status: z.enum(timestampStatuses),
	created_at: z.string()
});

export async function getFightManagementAccess(supabase: Supabase, fightId: string, userId: string) {
	const [fightResult, adminResult] = await Promise.all([supabase.from('fights').select('author_id,published,encounter_id').eq('id', fightId).maybeSingle(), supabase.from('admin_users').select('id').eq('id', userId).maybeSingle()]);
	if (fightResult.error || adminResult.error) return null;
	const fight = fightResult.data as {
		author_id?: string | null;
		published?: boolean;
		encounter_id?: string | null;
	} | null;
	if (!fight) return { fight: null, canManage: false };
	if (!fight.encounter_id) return { fight: null, canManage: false };
	const encounterResult = await supabase.from('encounters').select('kind').eq('id', fight.encounter_id).maybeSingle();
	if (encounterResult.error) return null;
	const encounter = encounterResult.data as { kind?: string | null } | null;
	if (!encounter?.kind || !isPublicFightKind(encounter.kind)) return { fight: null, canManage: false };
	return { fight, canManage: fight.author_id === userId || Boolean(adminResult.data) };
}

export async function listFightScreenshots(supabase: App.Locals['supabase'], fightId: string): Promise<FightScreenshot[]> {
	if (!supabase) return [];
	const { data, error: failure } = await supabase.from('fight_screenshots').select('id,fight_id,storage_path,kind,caption,position,created_at').eq('fight_id', fightId).order('position', { ascending: true }).order('created_at', { ascending: true }).order('id', { ascending: true });
	if (failure) error(503, 'Les captures d’écran sont temporairement indisponibles.');
	return z
		.array(screenshotSchema)
		.parse(data ?? [])
		.map((row) => ({
			id: row.id,
			kind: row.kind,
			caption: row.caption,
			url: '/api/captures/' + encodeURIComponent(row.id),
			position: row.position,
			created_at: row.created_at
		}));
}

export async function listFightTimestamps(supabase: App.Locals['supabase'], fightId: string, viewer: { id: string | null; canManage: boolean }): Promise<FightTimestamp[]> {
	if (!supabase) return [];
	const { data, error: failure } = await supabase.from('fight_timestamps').select('id,fight_id,author_id,title,label,seconds,status,created_at').eq('fight_id', fightId).order('seconds', { ascending: true }).order('created_at', { ascending: true });
	if (failure) error(503, 'Les timecodes sont temporairement indisponibles.');
	const rows = z
		.array(timestampSchema)
		.parse(data ?? [])
		.filter((row) => row.status === 'approved' || viewer.canManage || (viewer.id !== null && row.author_id === viewer.id));
	const authorIds = [...new Set(rows.map((row) => row.author_id).filter((id): id is string => Boolean(id)))];
	const names = new Map<string, string>();
	const avatars = new Map<string, string | null>();
	if (authorIds.length) {
		const { data: profiles } = await supabase.from('profiles').select('id,display_name,avatar_url').in('id', authorIds);
		for (const profile of profiles ?? []) {
			if (profile.id && profile.display_name) names.set(String(profile.id), String(profile.display_name));
			if (profile.id) avatars.set(String(profile.id), profile.avatar_url ? String(profile.avatar_url) : null);
		}
	}
	return rows.map((row) => ({
		...row,
		author_name: row.author_id ? (names.get(row.author_id) ?? null) : null,
		author_avatar_url: row.author_id ? (avatars.get(row.author_id) ?? null) : null
	}));
}

export async function getFavoriteState(supabase: App.Locals['supabase'], fightId: string, userId: string | null): Promise<{ count: number; favorited: boolean }> {
	if (!supabase) return { count: 0, favorited: false };
	const [countResult, ownResult] = await Promise.all([supabase.rpc('get_fight_favorite_count', { p_fight_id: fightId }), userId ? supabase.from('fight_favorites').select('fight_id').eq('user_id', userId).eq('fight_id', fightId).maybeSingle() : Promise.resolve({ data: null, error: null })]);
	if (countResult.error) error(503, 'Les favoris sont temporairement indisponibles.');
	if (ownResult.error) error(503, 'Les favoris sont temporairement indisponibles.');
	const count = z.coerce.number().int().nonnegative().catch(0).parse(countResult.data);
	return { count, favorited: Boolean(userId && ownResult.data) };
}

export async function listUserFavoriteRows(supabase: Supabase, userId: string) {
	const rows: { fight_id: string; created_at: string }[] = [];
	const pageSize = 500;
	for (let offset = 0; ; offset += pageSize) {
		const { data, error: failure } = await supabase
			.from('fight_favorites')
			.select('fight_id,created_at')
			.eq('user_id', userId)
			.order('created_at', { ascending: false })
			.order('fight_id', { ascending: true })
			.range(offset, offset + pageSize - 1);
		if (failure) error(503, 'Tes favoris sont temporairement indisponibles.');
		const page = z.array(z.object({ fight_id: z.string(), created_at: z.string() })).parse(data ?? []);
		rows.push(...page);
		if (page.length < pageSize) break;
	}
	return rows;
}

export type ScreenshotUpload = { file: File; kind: ScreenshotKind; caption: string; position: number };

function hasImageSignature(bytes: Uint8Array, type: string) {
	if (type === 'image/png') return [137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v);
	if (type === 'image/jpeg') return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
	if (type === 'image/webp') {
		const riff = String.fromCharCode(...bytes.slice(0, 4));
		const webp = String.fromCharCode(...bytes.slice(8, 12));
		return bytes.length >= 12 && riff === 'RIFF' && webp === 'WEBP';
	}
	return false;
}

export async function uploadFightScreenshots(supabase: Supabase, userId: string, uploads: readonly ScreenshotUpload[]) {
	if (!uploads.length) return { uploaded: [] as string[], error: '' };
	if (uploads.length > MAX_SCREENSHOTS_PER_FIGHT) {
		return { uploaded: [] as string[], error: `Limite de ${MAX_SCREENSHOTS_PER_FIGHT} captures par combat.` };
	}
	const savedPaths: string[] = [];
	async function failed(position: number, reason: string, status = 400) {
		const cleaned = await removeStoragePaths(supabase, savedPaths);
		return { status, uploaded: [] as string[], error: 'Capture ' + (position + 1) + ' non envoyée. ' + reason + (cleaned ? '' : ' Nettoyage en attente.') };
	}
	for (const upload of uploads) {
		const file = upload.file;
		const extension = screenshotExtensions[file.type as keyof typeof screenshotExtensions];
		if (!extension || !upload.kind || !screenshotKinds.includes(upload.kind)) {
			return failed(upload.position, 'Les captures doivent être des images PNG, JPEG ou WebP.');
		}
		if (file.size <= 0 || file.size > MAX_SCREENSHOT_BYTES) {
			return failed(upload.position, 'Chaque capture doit faire moins de 5 Mo.');
		}
		const caption = upload.caption.trim();
		if (caption.length > 200) {
			return failed(upload.position, 'La légende d’une capture est limitée à 200 caractères.');
		}
		const bytes = new Uint8Array(await file.arrayBuffer());
		if (bytes.byteLength > MAX_SCREENSHOT_BYTES || !hasImageSignature(bytes, file.type)) {
			return failed(upload.position, 'Le fichier envoyé n’est pas une image valide.');
		}
		const path = `${userId}/pending/${crypto.randomUUID()}.${extension}`;
		const { error: uploadError } = await supabase.storage
			.from(SCREENSHOT_BUCKET)
			.upload(path, bytes, { contentType: file.type, upsert: false, cacheControl: '0' })
			.catch(() => ({ error: { message: '' } }));
		if (uploadError) {
			const quota = /quota|insufficient storage|storage limit/i.test(uploadError.message) || ('statusCode' in uploadError && String(uploadError.statusCode) === '507');
			return failed(upload.position, writeBlockMessageFromError(uploadError.message) ?? (quota ? 'Quota de stockage atteint. Réessaie plus tard ou retire la capture.' : 'Réessaie avec les mêmes fichiers.'), 503);
		}
		savedPaths.push(path);
	}
	return { uploaded: savedPaths, error: '' };
}

export async function removeFightScreenshotRows(supabase: Supabase, fightId: string, ids: readonly string[]) {
	if (!ids.length) return { error: '' };
	const { data, error: fetchError } = await supabase
		.from('fight_screenshots')
		.select('id,storage_path')
		.eq('fight_id', fightId)
		.in('id', [...ids]);
	if (fetchError) return { error: 'Impossible de supprimer les captures sélectionnées.' };
	const paths = (data ?? []).map((row) => String(row.storage_path));
	const { data: deleted, error: deleteError } = await supabase
		.from('fight_screenshots')
		.delete()
		.eq('fight_id', fightId)
		.in('id', [...ids])
		.select('id');
	if (deleteError || deleted?.length !== ids.length) return { error: 'Impossible de supprimer les captures sélectionnées.' };
	if (!(await removeStoragePaths(supabase, paths))) return { error: 'Capture retirée. Nettoyage en attente.' };
	return { error: '' };
}

export async function listFightScreenshotPaths(supabase: Supabase, fightIds: readonly string[]): Promise<string[]> {
	if (!fightIds.length) return [];
	const { data, error: failure } = await supabase
		.from('fight_screenshots')
		.select('storage_path')
		.in('fight_id', [...fightIds]);
	if (failure || !data) error(503, 'Inventaire des captures indisponible.');
	return data.map((row) => String(row.storage_path)).filter(Boolean);
}

export async function removeStoragePaths(supabase: Supabase, paths: readonly string[]) {
	for (let i = 0; i < paths.length; i += 100) {
		const batch = paths.slice(i, i + 100);
		const result = await supabase.storage
			.from(SCREENSHOT_BUCKET)
			.remove([...batch])
			.catch(() => null);
		if (!result || result.error || !Array.isArray(result.data) || !batch.every((path) => result.data.some((row) => row.name === path))) return false;
	}
	return true;
}
