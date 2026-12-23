import { z } from 'zod';
import { isSafeHttpUrl } from './profile.js';
import { externalDomain } from './externalLink.js';

export const GUIDE_TITLE_MAX = 120;
export const GUIDE_BODY_MAX = 2000;
export const GUIDE_URL_MAX = 500;
export const GUIDE_BODY_MIN = 10;
// Miroir des limites du trigger SQL prepare_guide_entry (migration 20261219003400).
export { GUIDE_LIMIT_DAILY, GUIDE_LIMIT_PER_TARGET } from './limits.js';

export const guideTargetTypes = ['dungeon', 'class', 'achievement'] as const;
export type GuideTargetType = (typeof guideTargetTypes)[number];

export const guideKinds = ['tip', 'resource'] as const;

export const guideTargetTypeSchema = z.enum(guideTargetTypes);
export const guideKindSchema = z.enum(guideKinds);

export const guideEntrySchema = z.object({
	id: z.string(),
	target_type: guideTargetTypeSchema,
	target_id: z.string(),
	kind: guideKindSchema,
	title: z.string(),
	body: z.string(),
	url: z.string().nullable(),
	author_id: z.string().nullable(),
	author_name: z.string(),
	author_avatar_url: z.string().nullable().default(null),
	created_at: z.string()
});
export type GuideEntry = z.infer<typeof guideEntrySchema>;

export const guideEntryFormSchema = z
	.object({
		kind: guideKindSchema,
		title: z.string().trim().min(1, 'Indique un titre.').max(GUIDE_TITLE_MAX, `Le titre est limité à ${GUIDE_TITLE_MAX} caractères.`),
		body: z.string().trim().max(GUIDE_BODY_MAX, `Le texte est limité à ${GUIDE_BODY_MAX} caractères.`).default(''),
		url: z.string().trim().max(GUIDE_URL_MAX, `L’URL est limitée à ${GUIDE_URL_MAX} caractères.`).default('')
	})
	.superRefine((data, ctx) => {
		if (data.kind === 'tip') {
			if (data.body.length < GUIDE_BODY_MIN) {
				ctx.addIssue({
					code: 'custom',
					path: ['body'],
					message: `Le conseil doit contenir au moins ${GUIDE_BODY_MIN} caractères.`
				});
			}
			if (data.url) ctx.addIssue({ code: 'custom', path: ['url'], message: 'Un conseil ne peut pas contenir de lien externe.' });
		} else if (!data.url || !isSafeHttpUrl(data.url) || externalDomain(data.url) === '') {
			ctx.addIssue({ code: 'custom', path: ['url'], message: 'Indique une URL http(s) valide, sans espace ni domaine raccourci.' });
		}
	});

export function readGuideEntryForm(form: FormData) {
	return guideEntryFormSchema.safeParse({
		kind: form.get('kind') ?? '',
		title: form.get('title') ?? '',
		body: form.get('body') ?? '',
		url: form.get('url') ?? ''
	});
}
