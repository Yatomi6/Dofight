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
			url: supabase.storage.from(SCREENSHOT_BUCKET).getPublicUrl(row.storage_path).data.publicUrl,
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
	if (!uploads.length) return { uploaded: [] as string[], error: '' };
	if (uploads.length > MAX_SCREENSHOTS_PER_FIGHT) {
		return { uploaded: [] as string[], error: `Limite de ${MAX_SCREENSHOTS_PER_FIGHT} captures par combat.` };
	}
	const { data: existing, error: existingError } = await supabase.from('fight_screenshots').select('kind').eq('fight_id', fightId);
	if (existingError) return { uploaded: [] as string[], error: 'Impossible de vérifier les captures existantes. Réessaie plus tard.' };
	const existingKinds = (existing ?? []).map((row) => String(row.kind ?? ''));
	if (existingKinds.length + uploads.length > MAX_SCREENSHOTS_PER_FIGHT) {
		return { uploaded: [] as string[], error: `Limite de ${MAX_SCREENSHOTS_PER_FIGHT} captures par combat.` };
	}
	if (uploads.some((upload) => upload.kind === 'fin_combat') && existingKinds.includes('fin_combat')) {
		return {
			uploaded: [] as string[],
			error: 'Un écran de fin de combat existe déjà : supprime-le avant d’en ajouter un autre.'
		};
	}
	const savedPaths: string[] = [];
	const rollback = async (extraPath?: string) => {
		if (savedPaths.length) {
			try {
				await supabase.from('fight_screenshots').delete().eq('fight_id', fightId).in('storage_path', savedPaths);
			} catch {
				// Nettoyage au mieux.
			}
		}
		const paths = extraPath ? [...savedPaths, extraPath] : [...savedPaths];
		if (paths.length)
			await supabase.storage
				.from(SCREENSHOT_BUCKET)
				.remove(paths)
				.catch(() => undefined);
	};
	for (const upload of uploads) {
		const file = upload.file;
		const extension = screenshotExtensions[file.type as keyof typeof screenshotExtensions];
		if (!extension || !upload.kind || !screenshotKinds.includes(upload.kind)) {
			await rollback();
			return { uploaded: [], error: 'Les captures doivent être des images PNG, JPEG ou WebP.' };
		}
		if (file.size <= 0 || file.size > MAX_SCREENSHOT_BYTES) {
			await rollback();
			return { uploaded: [], error: 'Chaque capture doit faire moins de 5 Mo.' };
		}
		const caption = upload.caption.trim();
		if (caption.length > 200) {
			await rollback();
			return { uploaded: [], error: 'La légende d’une capture est limitée à 200 caractères.' };
		}
		const bytes = new Uint8Array(await file.arrayBuffer());
		if (bytes.byteLength > MAX_SCREENSHOT_BYTES || !hasImageSignature(bytes, file.type)) {
			await rollback();
			return { uploaded: [], error: 'Le fichier envoyé n’est pas une image valide.' };
		}
		const path = `${userId}/${fightId}/${crypto.randomUUID()}.${extension}`;
		const { error: uploadError } = await supabase.storage.from(SCREENSHOT_BUCKET).upload(path, bytes, { contentType: file.type, upsert: false });
		if (uploadError) {
			await rollback();
			return { uploaded: [], error: writeBlockMessageFromError(uploadError.message) ?? 'Impossible d’envoyer une capture. Réessaie plus tard.' };
		}
		const { error: insertError } = await supabase.from('fight_screenshots').insert({
			fight_id: fightId,
			storage_path: path,
			kind: upload.kind,
			caption,
			position: upload.position
		});
		if (insertError) {
			await rollback(path);
			const limitError = insertError.message.includes('SCREENSHOT_LIMIT');
			const endError = insertError.code === '23505' || insertError.message.includes('one_end_screen');
			const pathError = insertError.message.includes('INVALID_SCREENSHOT_PATH');
			const blocked = writeBlockMessageFromError(insertError.message);
			return {
				uploaded: [],
				error: blocked ?? (limitError ? `Limite de ${MAX_SCREENSHOTS_PER_FIGHT} captures par combat.` : endError ? 'Un seul écran de fin de combat est autorisé par combat.' : pathError ? 'Capture invalide.' : 'Impossible d’enregistrer une capture. Réessaie plus tard.')
			};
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
	const { error: deleteError } = await supabase
		.from('fight_screenshots')
		.delete()
		.eq('fight_id', fightId)
		.in('id', [...ids]);
	if (deleteError) return { error: 'Impossible de supprimer les captures sélectionnées.' };
	if (paths.length)
		await supabase.storage
			.from(SCREENSHOT_BUCKET)
			.remove(paths)
			.catch(() => undefined);
	return { error: '' };
}

export async function listFightScreenshotPaths(supabase: Supabase, fightIds: readonly string[]): Promise<string[]> {
	if (!fightIds.length) return [];
	const { data } = await supabase
		.from('fight_screenshots')
		.select('storage_path')
		.in('fight_id', [...fightIds]);
	return (data ?? []).map((row) => String(row.storage_path)).filter(Boolean);
}

export async function removeStoragePaths(supabase: Supabase, paths: readonly string[]) {
	if (!paths.length) return;
	await supabase.storage
		.from(SCREENSHOT_BUCKET)
		.remove([...paths])
		.catch(() => undefined);
}

export async function removeFightStorageFiles(supabase: Supabase, fightIds: readonly string[]) {
	const paths = await listFightScreenshotPaths(supabase, fightIds);
	await removeStoragePaths(supabase, paths);
}
