import { z } from 'zod';
import {
	MAX_SCREENSHOTS_PER_FIGHT, MAX_SCREENSHOT_BYTES, SCREENSHOT_MIME_TYPES,
	type ScreenshotKind
} from '../community.js';

const idSchema = z.string().regex(/^[a-z0-9-]+$/).max(100);

export const publicationSchema = z.object({
	encounterId: idSchema,
	description: z.string().trim().min(1).max(10000),
	turns: z.coerce.number().int().min(1).max(1000),
	durationHours: z.coerce.number().int().min(0).max(23),
	durationMinutes: z.coerce.number().int().min(0).max(59),
	durationSeconds: z.coerce.number().int().min(0).max(59),
	videoUrl: z.url().max(500).refine((value) => /^https?:\/\//i.test(value)),
	team: z.array(idSchema).min(1).max(8),
	participants: z.array(z.object({
		class_id: idSchema,
		level: z.coerce.number().int().min(1).max(200),
		stuff: z.string().trim().max(2000).transform((value) => value || null)
	})).min(1).max(8),
	achievements: z.array(idSchema).max(50)
}).refine((value) => value.durationHours * 3600 + value.durationMinutes * 60 + value.durationSeconds >= 1, {
	path: ['durationSeconds']
});

export type PublicationData = z.infer<typeof publicationSchema>;

export const totalDurationSeconds = (data: PublicationData) =>
	data.durationHours * 3600 + data.durationMinutes * 60 + data.durationSeconds;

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
		team,
		participants: team.map((classId, index) => ({
			class_id: classId,
			level: levels[index] ?? '',
			stuff: stuffs[index] ?? ''
		})),
		achievements: form.getAll('achievements')
	});
}

export type ScreenshotFormUpload = { file: File; kind: ScreenshotKind; caption: string };

function isFileEntry(value: FormDataEntryValue | null): value is File {
	return typeof value === 'object' && value !== null && 'arrayBuffer' in value && 'size' in value && 'type' in value;
}

function validImageFile(file: File) {
	if (!(SCREENSHOT_MIME_TYPES as readonly string[]).includes(file.type)) return 'Les captures doivent être des images PNG, JPEG ou WebP.';
	if (file.size <= 0) return 'Une capture envoyée est vide.';
	if (file.size > MAX_SCREENSHOT_BYTES) return 'Chaque capture doit faire moins de 5 Mo.';
	return '';
}

export function readScreenshotForm(form: FormData): { uploads: ScreenshotFormUpload[]; removals: string[]; error: string } {
	const removalResult = z.array(z.uuid()).max(MAX_SCREENSHOTS_PER_FIGHT)
		.safeParse([...new Set(form.getAll('removeScreenshot').map((value) => String(value)).filter(Boolean))]);
	if (!removalResult.success) return { uploads: [], removals: [], error: 'Capture à supprimer invalide.' };
	const removals = removalResult.data;
	const uploads: ScreenshotFormUpload[] = [];
	const endFiles = form.getAll('endScreen').filter((value) => isFileEntry(value) && value.size > 0) as File[];
	const otherFiles = form.getAll('otherScreenshots').filter((value) => isFileEntry(value) && value.size > 0) as File[];
	if (endFiles.length > 1) return { uploads: [], removals: [], error: 'Une seule capture d’écran de fin de combat à la fois.' };
	if (endFiles.length + otherFiles.length > MAX_SCREENSHOTS_PER_FIGHT) {
		return { uploads: [], removals: [], error: `Limite de ${MAX_SCREENSHOTS_PER_FIGHT} captures par envoi.` };
	}
	const endCaptionRaw = String(form.get('endScreenCaption') ?? '').trim();
	const otherCaptionRaw = String(form.get('otherCaption') ?? '').trim();
	if (endCaptionRaw.length > 200 || otherCaptionRaw.length > 200) {
		return { uploads: [], removals: [], error: 'La légende d’une capture est limitée à 200 caractères.' };
	}
	if (endFiles[0]) {
		const error = validImageFile(endFiles[0]);
		if (error) return { uploads: [], removals: [], error };
		uploads.push({ file: endFiles[0], kind: 'fin_combat', caption: endCaptionRaw });
	}
	for (const [index, file] of otherFiles.entries()) {
		const error = validImageFile(file);
		if (error) return { uploads: [], removals: [], error };
		const caption = otherFiles.length > 1 && otherCaptionRaw
			? `${otherCaptionRaw} (${index + 1})`.slice(0, 200)
			: otherCaptionRaw;
		uploads.push({ file, kind: 'autre', caption });
	}
	return { uploads, removals, error: '' };
}

export function publicationRpcError(message: string | undefined) {
	const code = message ?? '';
	if (code.includes('PROFILE_REQUIRED')) return { status: 400, message: 'Choisis d’abord un pseudo dans Mon compte avant de publier.' };
	if (code.includes('BANNED')) return { status: 403, message: 'Ton compte est suspendu : tu ne peux pas publier.' };
	if (code.includes('RATE_COOLDOWN')) return { status: 429, message: 'Patiente une minute entre deux publications.' };
	if (code.includes('RATE_DAILY')) return { status: 429, message: 'Limite de 5 publications par 24 heures atteinte. Réessaie plus tard.' };
	if (code.includes('RATE_TOTAL')) return { status: 429, message: 'Limite de 100 publications par compte atteinte.' };
	if (code.includes('INVALID_ENCOUNTER')) return { status: 400, message: 'Ce combat n’est plus disponible. Choisis un autre donjon.' };
	if (code.includes('INVALID_ACHIEVEMENT')) return { status: 400, message: 'Un succès choisi n’appartient pas à ce combat.' };
	if (code.includes('INVALID_TURNS') || code.includes('INVALID_DURATION') || code.includes('INVALID_DESCRIPTION') || code.includes('INVALID_VIDEO') || code.includes('INVALID_TEAM')) {
		return { status: 400, message: 'Vérifie le combat, la composition, les niveaux, les tours, le temps, la vidéo et la description.' };
	}
	if (code.includes('NOT_FOUND')) return { status: 404, message: 'Publication introuvable.' };
	if (code.includes('FORBIDDEN')) return { status: 403, message: 'Tu n’as pas le droit de modifier cette publication.' };
	if (code.includes('AUTH_REQUIRED')) return { status: 401, message: 'Connecte-toi pour publier un combat.' };
	return { status: 503, message: 'Impossible d’enregistrer le combat. Réessaie plus tard.' };
}
