import { z } from 'zod';
import { SUPPORT_FRAME_HOSTS, SUPPORT_IMAGE_HOSTS, sourceUrlMatchesHosts } from './csp.js';

export const SUPPORT_TITLE_MAX = 120;
export const SUPPORT_DESCRIPTION_MAX = 500;
export const SUPPORT_URL_MAX = 500;
export const SUPPORT_EMBED_URL_MAX = 1000;
export const SUPPORT_ADSENSE_CLIENT_MAX = 40;
export const SUPPORT_ADSENSE_SLOT_MAX = 30;
export const SUPPORT_ENTRY_LIMIT = 100;
export const SUPPORT_ENTRY_SELECT = 'id,kind,title,description,url,image_url,embed_url,adsense_client,adsense_slot,active,sort_order,created_at,updated_at';
export const SUPPORT_EMBED_ERROR = 'URL d’iframe invalide. Utilise un domaine publicitaire autorisé en HTTPS (googlesyndication.com, doubleclick.net, google.com).';
export const SUPPORT_IMAGE_ERROR = 'URL d’image invalide. Utilise api.dofindex.com, *.supabase.co, cdn.discordapp.com ou un domaine publicitaire autorisé en HTTPS.';

export const SUPPORT_ENTRY_KINDS = ['link', 'ad'] as const;
export type SupportEntryKind = (typeof SUPPORT_ENTRY_KINDS)[number];
export const SUPPORT_AD_FORMATS = ['banner', 'iframe', 'adsense'] as const;
export type SupportAdFormat = (typeof SUPPORT_AD_FORMATS)[number];

const httpsUrlPattern = /^https:\/\/[^\s]+$/i;
const adsenseClientPattern = /^ca-pub-[0-9]{16}$/;
const adsenseSlotPattern = /^[0-9]{6,20}$/;

export function adsenseCmpCertified(value: string | null | undefined): boolean {
	return (value ?? '').trim().toLowerCase() === 'true';
}

export function filterAdsenseForCmp<T extends Pick<SupportEntry, 'adsenseClient' | 'adsenseSlot'>>(ads: readonly T[], cmpCertified: boolean): T[] {
	return cmpCertified ? [...ads] : ads.filter((ad) => !ad.adsenseClient && !ad.adsenseSlot);
}

export function validAdsenseClient(value: string | null | undefined): string | null {
	const client = (value ?? '').trim();
	return adsenseClientPattern.test(client) ? client : null;
}

export function isAllowedSupportFrameUrl(value: string): boolean {
	return sourceUrlMatchesHosts(value, SUPPORT_FRAME_HOSTS);
}

export function isAllowedSupportImageUrl(value: string): boolean {
	return sourceUrlMatchesHosts(value, SUPPORT_IMAGE_HOSTS);
}

export function adsTxtContent(clients: readonly (string | null | undefined)[]): string {
	const publishers = new Set<string>();
	for (const value of clients) {
		const client = validAdsenseClient(value);
		if (client) publishers.add(client.slice('ca-pub-'.length));
	}
	if (!publishers.size) return '# Aucun éditeur Google AdSense actif.\n';
	return [...publishers].map((publisher) => `google.com, pub-${publisher}, DIRECT, f08c47fec0942fa0`).join('\n') + '\n';
}

export const supportEntryRowSchema = z
	.object({
		id: z.string(),
		kind: z.enum(SUPPORT_ENTRY_KINDS),
		title: z.string(),
		description: z.string(),
		url: z.string().nullable(),
		image_url: z.string().nullable(),
		embed_url: z.string().nullable(),
		adsense_client: z.string().nullable(),
		adsense_slot: z.string().nullable(),
		active: z.boolean(),
		sort_order: z.number().int(),
		created_at: z.string(),
		updated_at: z.string()
	})
	.transform((row) => ({
		id: row.id,
		kind: row.kind,
		title: row.title,
		description: row.description,
		url: row.url,
		imageUrl: row.image_url,
		embedUrl: row.embed_url,
		adsenseClient: row.adsense_client,
		adsenseSlot: row.adsense_slot,
		active: row.active,
		sortOrder: row.sort_order,
		createdAt: row.created_at,
		updatedAt: row.updated_at
	}));
export type SupportEntry = z.output<typeof supportEntryRowSchema>;

export function parseSupportEntries(rows: unknown): SupportEntry[] {
	return z.array(supportEntryRowSchema).parse(rows ?? []);
}

export function supportEntryFormat(entry: Pick<SupportEntry, 'kind' | 'embedUrl' | 'adsenseClient'>): 'link' | SupportAdFormat {
	if (entry.kind === 'link') return 'link';
	if (entry.adsenseClient) return 'adsense';
	if (entry.embedUrl) return 'iframe';
	return 'banner';
}

export function adsenseEntryFromEnv(client: string | null | undefined, slot: string | null | undefined): SupportEntry | null {
	const adsenseClient = validAdsenseClient(client);
	const adsenseSlot = (slot ?? '').trim();
	if (!adsenseClient || !adsenseSlotPattern.test(adsenseSlot)) return null;
	return {
		id: 'env-adsense',
		kind: 'ad',
		title: 'Google AdSense',
		description: '',
		url: null,
		imageUrl: null,
		embedUrl: null,
		adsenseClient,
		adsenseSlot,
		active: true,
		sortOrder: 1000,
		createdAt: '1970-01-01T00:00:00.000Z',
		updatedAt: '1970-01-01T00:00:00.000Z'
	};
}

export const supportEntryFormSchema = z
	.object({
		id: z.union([z.uuid(), z.literal('')]).optional(),
		kind: z.enum(SUPPORT_ENTRY_KINDS),
		title: z.string().trim().min(1, 'Donne un titre à cette entrée.').max(SUPPORT_TITLE_MAX, `Le titre est limité à ${SUPPORT_TITLE_MAX} caractères.`),
		description: z.string().trim().max(SUPPORT_DESCRIPTION_MAX, `La description est limitée à ${SUPPORT_DESCRIPTION_MAX} caractères.`).default(''),
		url: z.string().trim().max(SUPPORT_URL_MAX, `L’URL est limitée à ${SUPPORT_URL_MAX} caractères.`).default(''),
		imageUrl: z.string().trim().max(SUPPORT_URL_MAX, `L’URL de l’image est limitée à ${SUPPORT_URL_MAX} caractères.`).default(''),
		embedUrl: z.string().trim().max(SUPPORT_EMBED_URL_MAX, `L’URL de l’iframe est limitée à ${SUPPORT_EMBED_URL_MAX} caractères.`).default(''),
		adsenseClient: z.string().trim().max(SUPPORT_ADSENSE_CLIENT_MAX, 'Identifiant éditeur AdSense trop long.').default(''),
		adsenseSlot: z.string().trim().max(SUPPORT_ADSENSE_SLOT_MAX, 'Identifiant d’emplacement AdSense trop long.').default(''),
		active: z.preprocess((value) => value === 'on' || value === 'true' || value === true, z.boolean()),
		sortOrder: z.coerce.number().int('L’ordre doit être un nombre entier.').min(-1000).max(1000).default(0)
	})
	.superRefine((entry, context) => {
		const addIssue = (path: string, message: string) => context.addIssue({ code: 'custom', path: [path], message });
		if (entry.kind === 'link') {
			if (!httpsUrlPattern.test(entry.url)) addIssue('url', 'Indique une URL https valide pour le lien.');
			if (entry.imageUrl || entry.embedUrl || entry.adsenseClient || entry.adsenseSlot) {
				addIssue('url', 'Un lien de soutien ne prend pas d’image, d’iframe ni de code publicitaire.');
			}
			return;
		}
		if (entry.adsenseClient || entry.adsenseSlot) {
			if (!adsenseClientPattern.test(entry.adsenseClient)) {
				addIssue('adsenseClient', 'Indique un identifiant éditeur AdSense au format ca-pub-1234567890123456.');
			}
			if (!adsenseSlotPattern.test(entry.adsenseSlot)) {
				addIssue('adsenseSlot', 'Indique un identifiant d’emplacement AdSense numérique.');
			}
			if (entry.url || entry.imageUrl || entry.embedUrl) addIssue('adsenseClient', 'Choisis un seul format publicitaire.');
			return;
		}
		if (entry.embedUrl) {
			if (!httpsUrlPattern.test(entry.embedUrl) || !isAllowedSupportFrameUrl(entry.embedUrl)) addIssue('embedUrl', SUPPORT_EMBED_ERROR);
			if (entry.url || entry.imageUrl) addIssue('embedUrl', 'Choisis soit une iframe publicitaire, soit une bannière, pas les deux.');
			return;
		}
		if (!httpsUrlPattern.test(entry.url)) addIssue('url', 'Indique une URL https valide pour la bannière.');
		if (!httpsUrlPattern.test(entry.imageUrl) || !isAllowedSupportImageUrl(entry.imageUrl)) addIssue('imageUrl', SUPPORT_IMAGE_ERROR);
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
