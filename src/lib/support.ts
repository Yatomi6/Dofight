import { z } from 'zod';

export const SUPPORT_TITLE_MAX = 120;
export const SUPPORT_DESCRIPTION_MAX = 500;
export const SUPPORT_URL_MAX = 500;
export const SUPPORT_EMBED_URL_MAX = 1000;
export const SUPPORT_ENTRY_SELECT = 'id,kind,title,description,url,image_url,embed_url,active,sort_order,created_at,updated_at';

export const SUPPORT_ENTRY_KINDS = ['link', 'ad'] as const;
export type SupportEntryKind = (typeof SUPPORT_ENTRY_KINDS)[number];

const httpUrlPattern = /^https?:\/\/[^\s]+$/i;

export const supportEntryRowSchema = z.object({
	id: z.string(),
	kind: z.enum(SUPPORT_ENTRY_KINDS),
	title: z.string(),
	description: z.string(),
	url: z.string().nullable(),
	image_url: z.string().nullable(),
	embed_url: z.string().nullable(),
	active: z.boolean(),
	sort_order: z.number().int(),
	created_at: z.string(),
	updated_at: z.string()
});
export type SupportEntry = {
	id: string;
	kind: SupportEntryKind;
	title: string;
	description: string;
	url: string | null;
	imageUrl: string | null;
	embedUrl: string | null;
	active: boolean;
	sortOrder: number;
	createdAt: string;
	updatedAt: string;
};

export function parseSupportEntries(rows: unknown): SupportEntry[] {
	return z.array(supportEntryRowSchema).parse(rows ?? []).map((row) => ({
		id: row.id,
		kind: row.kind,
		title: row.title,
		description: row.description,
		url: row.url,
		imageUrl: row.image_url,
		embedUrl: row.embed_url,
		active: row.active,
		sortOrder: row.sort_order,
		createdAt: row.created_at,
		updatedAt: row.updated_at
	}));
}

export const supportEntryFormSchema = z.object({
	id: z.union([z.uuid(), z.literal('')]).optional(),
	kind: z.enum(SUPPORT_ENTRY_KINDS),
	title: z.string().trim()
		.min(1, 'Donne un titre à cette entrée.')
		.max(SUPPORT_TITLE_MAX, `Le titre est limité à ${SUPPORT_TITLE_MAX} caractères.`),
	description: z.string().trim()
		.max(SUPPORT_DESCRIPTION_MAX, `La description est limitée à ${SUPPORT_DESCRIPTION_MAX} caractères.`)
		.default(''),
	url: z.string().trim().max(SUPPORT_URL_MAX, `L’URL est limitée à ${SUPPORT_URL_MAX} caractères.`).default(''),
	imageUrl: z.string().trim().max(SUPPORT_URL_MAX, `L’URL de l’image est limitée à ${SUPPORT_URL_MAX} caractères.`).default(''),
	embedUrl: z.string().trim().max(SUPPORT_EMBED_URL_MAX, `L’URL de l’iframe est limitée à ${SUPPORT_EMBED_URL_MAX} caractères.`).default(''),
	active: z.preprocess((value) => value === 'on' || value === 'true' || value === true, z.boolean()),
	sortOrder: z.coerce.number().int('L’ordre doit être un nombre entier.').min(-1000).max(1000).default(0)
}).superRefine((entry, context) => {
	const addIssue = (path: string, message: string) => context.addIssue({ code: 'custom', path: [path], message });
	if (entry.kind === 'link') {
		if (!httpUrlPattern.test(entry.url)) addIssue('url', 'Indique une URL http(s) valide pour le lien.');
		if (entry.imageUrl || entry.embedUrl) addIssue('url', 'Un lien de soutien ne prend pas d’image ni d’iframe publicitaire.');
		return;
	}
	if (entry.embedUrl) {
		if (!httpUrlPattern.test(entry.embedUrl)) addIssue('embedUrl', 'Indique une URL http(s) valide pour l’iframe publicitaire.');
		if (entry.url || entry.imageUrl) addIssue('embedUrl', 'Choisis soit une iframe publicitaire, soit une bannière, pas les deux.');
		return;
	}
	if (!httpUrlPattern.test(entry.url)) addIssue('url', 'Indique une URL http(s) valide pour la bannière.');
	if (!httpUrlPattern.test(entry.imageUrl)) addIssue('imageUrl', 'Indique une URL http(s) valide pour l’image de la bannière.');
});

export type SupportEntryForm = z.infer<typeof supportEntryFormSchema>;

export function supportHost(url: string | null | undefined): string {
	if (!url) return '';
	try {
		return new URL(url).hostname.replace(/^www\./, '');
	} catch {
		return '';
	}
}
