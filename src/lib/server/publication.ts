import { z } from 'zod';
import { getEncounter } from './catalogue.js';
import type { Encounter } from '../catalogue.js';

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

export async function checkPublicationReferences(supabase: NonNullable<App.Locals['supabase']>, data: PublicationData) {
	const encounter = await getEncounter(supabase, data.encounterId);
	if (!encounter || encounter.is_demo) {
		return { message: 'Ce combat n’est plus disponible. Choisis une autre proposition.' };
	}
	const classIds = [...new Set(data.participants.map((participant) => participant.class_id))];
	const classCheck = await supabase.from('classes').select('id').in('id', classIds);
	if (classCheck.error) return { message: 'La publication est temporairement indisponible.' };
	if ((classCheck.data ?? []).length !== classIds.length) {
		return { message: 'La composition contient une classe inconnue.' };
	}
	const achievementIds = [...new Set(data.achievements)];
	if (achievementIds.length) {
		const achievementCheck = await supabase.from('achievements')
			.select('id').eq('encounter_id', encounter.id).in('id', achievementIds);
		if (achievementCheck.error) return { message: 'La publication est temporairement indisponible.' };
		if ((achievementCheck.data ?? []).length !== achievementIds.length) {
			return { message: 'Un succès choisi n’appartient pas à ce combat.' };
		}
	}
	return { encounter: encounter as Encounter, achievementIds };
}
