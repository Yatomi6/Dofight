import { z } from 'zod';

export const REMOVAL_TARGET_TYPES = [
	{ value: 'fight', label: 'Combat' },
	{ value: 'record', label: 'Record ou performance' },
	{ value: 'screenshot', label: 'Capture d’écran' },
	{ value: 'timestamp', label: 'Timecode' },
	{ value: 'guide_entry', label: 'Contribution de guide' },
	{ value: 'profile', label: 'Profil' },
	{ value: 'other', label: 'Autre contenu ou demande' }
] as const;

export type RemovalTargetType = (typeof REMOVAL_TARGET_TYPES)[number]['value'];
export const removalTargetValues = REMOVAL_TARGET_TYPES.map((target) => target.value) as [RemovalTargetType, ...RemovalTargetType[]];

export const REMOVAL_MESSAGE_MIN = 20;
export const REMOVAL_MESSAGE_MAX = 2000;

export const removalRequestSchema = z
	.object({
		requester_name: z.string().trim().min(2, 'Indique ton nom (2 caractères minimum).').max(80, 'Le nom est limité à 80 caractères.'),
		requester_email: z.string().trim().max(254, 'L’adresse e-mail est trop longue.').email('Indique une adresse e-mail valide.'),
		target_type: z.enum(removalTargetValues, 'Choisis le type de contenu concerné.'),
		target_url: z
			.string()
			.trim()
			.max(500, 'Le lien est limité à 500 caractères.')
			.default('')
			.refine((value) => value === '' || /^https?:\/\/[^\s]+$/i.test(value), 'Le lien doit commencer par http:// ou https://.'),
		target_label: z.string().trim().max(200, 'Le libellé est limité à 200 caractères.').default(''),
		message: z.string().trim().min(REMOVAL_MESSAGE_MIN, `Explique ta demande en ${REMOVAL_MESSAGE_MIN} caractères minimum.`).max(REMOVAL_MESSAGE_MAX, `La demande est limitée à ${REMOVAL_MESSAGE_MAX} caractères.`)
	})
	.superRefine((data, ctx) => {
		if ((data.target_type === 'profile' || data.target_type === 'other') && data.target_url === '' && data.target_label === '') {
			ctx.addIssue({ code: 'custom', path: ['target_url'], message: 'Indique le lien de la page ou du contenu concerné.' });
		}
	});

export type RemovalRequestInput = z.infer<typeof removalRequestSchema>;

export function readRemovalRequestForm(form: FormData) {
	return removalRequestSchema.safeParse({
		requester_name: form.get('requesterName') ?? '',
		requester_email: form.get('requesterEmail') ?? '',
		target_type: form.get('targetType') ?? 'other',
		target_url: form.get('targetUrl') ?? '',
		target_label: form.get('targetLabel') ?? '',
		message: form.get('message') ?? ''
	});
}

export function removalTargetLabel(value: string) {
	return REMOVAL_TARGET_TYPES.find((target) => target.value === value)?.label ?? 'Contenu';
}

export function removalStatusLabel(status: string) {
	if (status === 'resolved') return 'Traitée';
	if (status === 'dismissed') return 'Rejetée';
	return 'À traiter';
}

export function sanctionKindLabel(kind: string) {
	return kind === 'warning' ? 'Avertissement' : 'Suspension';
}

export function sanctionDurationLabel(expiresAt: string | null, liftedAt: string | null) {
	if (liftedAt) return 'Levée';
	if (!expiresAt) return 'Définitive';
	return 'Temporaire';
}

export const REPORT_REMOVABLE_TARGETS = ['fight', 'record', 'screenshot', 'guide_entry', 'timestamp'] as const;

export function isReportRemovable(targetType: string): boolean {
	return (REPORT_REMOVABLE_TARGETS as readonly string[]).includes(targetType);
}
