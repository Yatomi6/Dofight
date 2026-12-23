import { SCREENSHOT_MAX_TOTAL_BYTES } from '../imageCompression.js';
import { z } from 'zod';
import { PARTICIPANT_LEVEL_MAX, PARTICIPANT_LEVEL_MIN } from '../catalogue.js';
import { gameVersionSchema } from '../gameVersion.js';
import { MAX_SCREENSHOTS_PER_FIGHT, MAX_SCREENSHOT_BYTES, SCREENSHOT_MIME_TYPES, screenshotKinds, type ScreenshotKind } from '../community.js';
import { writeBlockMessageFromError } from './siteSettings.js';
import { externalDomain } from '../externalLink.js';

const idSchema = z
	.string()
	.regex(/^[a-z0-9-]+$/)
	.max(100);
// Miroir des limites anti-spam des RPC create_fight/update_fight (migration 20261220000800).
export { PUBLICATION_COOLDOWN_SECONDS, PUBLICATION_DAILY_LIMIT, PUBLICATION_TOTAL_LIMIT } from '../limits.js';
import { PUBLICATION_COOLDOWN_SECONDS, PUBLICATION_DAILY_LIMIT, PUBLICATION_TOTAL_LIMIT } from '../limits.js';

export const publicationSchema = z
	.object({
		encounterId: idSchema,
		description: z
			.string()
			.trim()
			.min(1)
			.max(10000)
			.transform((value) => value.replace(/\r\n?/g, '\n')),
		turns: z.coerce.number().int().min(1).max(1000),
		durationHours: z.coerce.number().int().min(0).max(23),
		durationMinutes: z.coerce.number().int().min(0).max(59),
		durationSeconds: z.coerce.number().int().min(0).max(59),
		videoUrl: z
			.url()
			.max(500)
			.refine((value) => /^https?:\/\//i.test(value) && externalDomain(value) !== ''),
		gameVersion: gameVersionSchema,
		team: z.array(idSchema).min(1).max(8),
		participants: z
			.array(
				z.object({
					class_id: idSchema,
					level: z.coerce.number().int().min(PARTICIPANT_LEVEL_MIN).max(PARTICIPANT_LEVEL_MAX),
					stuff: z
						.string()
						.trim()
						.max(2000)
						.transform((value) => value || null)
				})
			)
			.min(1)
			.max(8),
		achievements: z.array(idSchema).max(50)
	})
	.refine((value) => value.durationHours * 3600 + value.durationMinutes * 60 + value.durationSeconds >= 1, {
		path: ['durationSeconds']
	});

export type PublicationData = z.infer<typeof publicationSchema>;

export const totalDurationSeconds = (data: PublicationData) => data.durationHours * 3600 + data.durationMinutes * 60 + data.durationSeconds;

export function readPublicationForm(form: FormData) {
	const team = form.getAll('team').map((value) => String(value));
	const levels = form.getAll('level').map((value) => String(value));
	const stuffs = form.getAll('stuff').map((value) => String(value));
	return publicationSchema.safeParse({
		encounterId: form.get('encounterId') ?? '',
		description: form.get('description') ?? '',
		turns: form.get('turns') ?? '',
		durationHours: form.get('durationHours') ?? '',
		durationMinutes: form.get('durationMinutes') ?? '',
		durationSeconds: form.get('durationSeconds') ?? '',
		videoUrl: form.get('videoUrl') ?? '',
		gameVersion: form.get('gameVersion') ?? '',
		team,
		participants: team.map((classId, index) => ({
			class_id: classId,
			level: levels[index] ?? '',
			stuff: stuffs[index] ?? ''
		})),
		achievements: form.getAll('achievements')
	});
}

export function publicationFormMessage(error: { issues: readonly { path: readonly PropertyKey[] }[] }): string {
	const gameVersionIssue = error.issues.some((issue) => issue.path[0] === 'gameVersion');
	if (gameVersionIssue) return 'Indique une version du jeu valide (chiffres et points, par exemple 3.8.4.9, 30 caractères maximum).';
	const levelIssue = error.issues.some((issue) => issue.path[0] === 'participants' && issue.path.includes('level'));
	if (levelIssue) return `Le niveau de chaque personnage doit être compris entre ${PARTICIPANT_LEVEL_MIN} et ${PARTICIPANT_LEVEL_MAX}.`;
	return 'Vérifie le combat, la version du jeu, la composition, les niveaux, les tours, le temps, la vidéo et la description.';
}

export type ScreenshotFormUpload = { file: File; kind: ScreenshotKind; caption: string; position: number };
export type ScreenshotFormUpdate = { id: string; kind: ScreenshotKind; caption: string; position: number };

const screenshotManifestSchema = z.array(
	z.discriminatedUnion('type', [
		z.object({
			type: z.literal('existing'),
			id: z.uuid(),
			kind: z.enum(screenshotKinds),
			caption: z.string()
		}),
		z.object({
			type: z.literal('new'),
			fileIndex: z.coerce.number().int().min(0),
			kind: z.enum(screenshotKinds),
			caption: z.string()
		})
	])
);

function isFileEntry(value: FormDataEntryValue | null): value is File {
	return typeof value === 'object' && value !== null && 'arrayBuffer' in value && 'size' in value && 'type' in value;
}

function validImageFile(file: File) {
	if (!(SCREENSHOT_MIME_TYPES as readonly string[]).includes(file.type)) return 'Les captures doivent être des images PNG, JPEG ou WebP.';
	if (file.size <= 0) return 'Une capture envoyée est vide.';
	if (file.size > MAX_SCREENSHOT_BYTES) return 'Chaque capture doit faire moins de 5 Mo.';
	return '';
}

export function readScreenshotForm(form: FormData, existingIds: readonly string[] | null = null): { uploads: ScreenshotFormUpload[]; updates: ScreenshotFormUpdate[]; error: string; manifestProvided: boolean } {
	const empty = {
		uploads: [] as ScreenshotFormUpload[],
		updates: [] as ScreenshotFormUpdate[],
		manifestProvided: false
	};
	const rawManifest = form.get('screenshotManifest');
	if (rawManifest === null) {
		const hasFiles = form.getAll('screenshots').some((value) => isFileEntry(value) && value.size > 0);
		const hasLegacyFields = form.has('endScreen') || form.has('otherScreenshots');
		if (hasFiles || hasLegacyFields) return { ...empty, error: 'Formulaire de captures invalide. Recharge la page.' };
		return { ...empty, error: '' };
	}
	let json: unknown;
	try {
		json = JSON.parse(String(rawManifest));
	} catch {
		return { ...empty, error: 'Formulaire de captures invalide. Recharge la page.' };
	}
	const parsed = screenshotManifestSchema.safeParse(json);
	if (!parsed.success) return { ...empty, error: 'Formulaire de captures invalide. Recharge la page.' };
	const manifest = parsed.data;
	if (manifest.length > MAX_SCREENSHOTS_PER_FIGHT) {
		return { ...empty, error: `Limite de ${MAX_SCREENSHOTS_PER_FIGHT} captures par combat.` };
	}
	if (manifest.filter((item) => item.kind === 'fin_combat').length > 1) {
		return { ...empty, error: 'Une seule capture peut être l’écran de fin de combat.' };
	}
	const files = form.getAll('screenshots').filter((value): value is File => isFileEntry(value) && value.size > 0);
	if (files.reduce((sum, file) => sum + file.size, 0) > SCREENSHOT_MAX_TOTAL_BYTES) return { ...empty, error: 'Les captures dépassent 3,5 Mo au total.' };
	const allowedIds = existingIds ? new Set(existingIds) : null;
	const seenExisting = new Set<string>();
	const seenFiles = new Set<number>();
	const uploads: ScreenshotFormUpload[] = [];
	const updates: ScreenshotFormUpdate[] = [];
	for (const [position, item] of manifest.entries()) {
		const caption = item.caption.trim();
		if (caption.length > 200) {
			return { ...empty, error: 'La légende d’une capture est limitée à 200 caractères.' };
		}
		if (item.type === 'existing') {
			if (!allowedIds || !allowedIds.has(item.id)) return { ...empty, error: 'Capture à modifier introuvable.' };
			if (seenExisting.has(item.id)) return { ...empty, error: 'Capture en double dans le formulaire.' };
			seenExisting.add(item.id);
			updates.push({ id: item.id, kind: item.kind, caption, position });
			continue;
		}
		const file = files[item.fileIndex];
		if (!file || seenFiles.has(item.fileIndex)) return { ...empty, error: 'Capture envoyée invalide.' };
		const error = validImageFile(file);
		if (error) return { ...empty, error };
		seenFiles.add(item.fileIndex);
		uploads.push({ file, kind: item.kind, caption, position });
	}
	if (files.length !== seenFiles.size) return { ...empty, error: 'Capture envoyée invalide.' };
	return { uploads, updates, error: '', manifestProvided: true };
}

export function publicationRpcError(message: string | undefined) {
	const code = message ?? '';
	if (code.includes('STALE_PUBLICATION')) return { status: 409, message: 'Cette publication a changé. Copie tes modifications puis recharge la page.' };
	const blocked = writeBlockMessageFromError(code);
	if (blocked) return { status: 503, message: blocked };
	if (code.includes('PROFILE_REQUIRED')) return { status: 400, message: 'Choisis d’abord un pseudo dans Mon compte avant de publier.' };
	if (code.includes('BANNED')) return { status: 403, message: 'Ton compte est suspendu : tu ne peux pas publier.' };
	if (code.includes('RATE_COOLDOWN')) return { status: 429, message: `Patiente ${PUBLICATION_COOLDOWN_SECONDS} secondes entre deux publications.` };
	if (code.includes('RATE_DAILY'))
		return {
			status: 429,
			message: `Limite de ${PUBLICATION_DAILY_LIMIT} publications par 24 heures atteinte. Réessaie plus tard.`
		};
	if (code.includes('RATE_TOTAL')) return { status: 429, message: `Limite de ${PUBLICATION_TOTAL_LIMIT} publications par compte atteinte.` };
	if (code.includes('INVALID_ENCOUNTER')) return { status: 400, message: 'Ce combat n’est plus disponible. Choisis un autre donjon.' };
	if (code.includes('INVALID_ACHIEVEMENT')) return { status: 400, message: 'Un succès choisi n’appartient pas à ce combat.' };
	if (code.includes('INVALID_GAME_VERSION')) return { status: 400, message: 'Indique la version du jeu de ce combat.' };
	if (code.includes('INVALID_TURNS') || code.includes('INVALID_DURATION') || code.includes('INVALID_DESCRIPTION') || code.includes('INVALID_VIDEO') || code.includes('INVALID_TEAM')) {
		return {
			status: 400,
			message: 'Vérifie le combat, la version du jeu, la composition, les niveaux, les tours, le temps, la vidéo et la description.'
		};
	}
	if (code.includes('NOT_FOUND')) return { status: 404, message: 'Publication introuvable.' };
	if (code.includes('FORBIDDEN')) return { status: 403, message: 'Tu n’as pas le droit de modifier cette publication.' };
	if (code.includes('AUTH_REQUIRED')) return { status: 401, message: 'Connecte-toi pour publier un combat.' };
	return { status: 503, message: 'Impossible d’enregistrer le combat. Réessaie plus tard.' };
}
