import { z } from 'zod';
import { externalDomain } from './externalLink.js';

export const MAX_PROFILE_BIO = 1000;
export const MAX_PROFILE_LINKS = 5;

export function suggestedDisplayNameFromDiscord(user: { user_metadata?: Record<string, unknown> | null } | null | undefined): string {
	const metadata = user?.user_metadata ?? {};
	for (const value of [metadata.full_name, metadata.global_name, metadata.name, metadata.preferred_username, metadata.user_name, metadata.username]) {
		if (typeof value !== 'string') continue;
		const name = value
			.trim()
			.replace(/#\d{1,4}$/, '')
			.replace(/\s+/g, ' ')
			.slice(0, 40)
			.trim();
		if (name.length >= 2) return name;
	}
	return '';
}

export function parseAvatarUrl(raw: unknown): string | null {
	if (typeof raw !== 'string') return null;
	const value = raw.trim();
	if (value.length < 10 || value.length > 500 || /\s/.test(value)) return null;
	try {
		const url = new URL(value);
		if (url.protocol === 'https:') return url.toString();
		if (url.protocol === 'http:' && (url.hostname === '127.0.0.1' || url.hostname === 'localhost')) return url.toString();
	} catch {
		return null;
	}
	return null;
}

export function discordAvatarUrlFromUser(user: { user_metadata?: Record<string, unknown> | null } | null | undefined): string | null {
	const metadata = user?.user_metadata ?? {};
	for (const value of [metadata.avatar_url, metadata.picture]) {
		const url = parseAvatarUrl(value);
		if (url) return url;
	}
	return null;
}

export function displayAvatarUrl(raw: unknown): string | null {
	const safe = parseAvatarUrl(raw);
	if (!safe) return null;
	try {
		const url = new URL(safe);
		if (url.hostname === 'cdn.discordapp.com' && !url.searchParams.has('size')) url.searchParams.set('size', '128');
		return url.toString();
	} catch {
		return safe;
	}
}

export function isSafeHttpUrl(value: string) {
	if (/\s/.test(value)) return false;
	try {
		const url = new URL(value);
		return (url.protocol === 'http:' || url.protocol === 'https:') && !url.username && !url.password && externalDomain(value) !== '';
	} catch {
		return false;
	}
}

const profileLinkSchema = z.object({
	label: z.string().trim().min(1).max(40),
	url: z.string().trim().min(1).max(300).refine(isSafeHttpUrl, 'Lien invalide (http ou https).')
});
export type ProfileLink = z.infer<typeof profileLinkSchema>;

const profileLinksSchema = z
	.array(profileLinkSchema)
	.max(MAX_PROFILE_LINKS)
	.superRefine((links, ctx) => {
		const seen = new Set<string>();
		for (const [index, link] of links.entries()) {
			const key = link.url.toLowerCase();
			if (seen.has(key)) ctx.addIssue({ code: 'custom', path: [index, 'url'], message: 'Ce lien est déjà présent.' });
			seen.add(key);
		}
	});

export function parseProfileLinks(raw: unknown): ProfileLink[] {
	if (!Array.isArray(raw)) return [];
	const links: ProfileLink[] = [];
	const seen = new Set<string>();
	for (const item of raw) {
		if (links.length >= MAX_PROFILE_LINKS) break;
		const parsed = profileLinkSchema.safeParse(item);
		if (!parsed.success) continue;
		const key = parsed.data.url.toLowerCase();
		if (seen.has(key)) continue;
		seen.add(key);
		links.push(parsed.data);
	}
	return links;
}

export const profileFormSchema = z.object({
	displayName: z
		.string()
		.trim()
		.min(2)
		.max(40)
		// eslint-disable-next-line no-control-regex -- interdit volontairement les caractères de contrôle dans le pseudo.
		.regex(/^[^\u0000-\u001f\u007f]+$/, 'Pseudo invalide.'),
	bio: z.string().trim().max(MAX_PROFILE_BIO, 'La bio est limitée à 1000 caractères.').default(''),
	links: profileLinksSchema
});
export type ProfileFormData = z.infer<typeof profileFormSchema>;

export function readProfileForm(form: FormData) {
	const labels = form.getAll('linkLabel').map(String);
	const urls = form.getAll('linkUrl').map(String);
	const links: { label: string; url: string }[] = [];
	const count = Math.max(labels.length, urls.length);
	for (let index = 0; index < count; index += 1) {
		const label = (labels[index] ?? '').trim();
		const url = (urls[index] ?? '').trim();
		if (!label && !url) continue;
		links.push({ label, url });
	}
	return profileFormSchema.safeParse({
		displayName: form.get('displayName') ?? '',
		bio: form.get('bio') ?? '',
		links
	});
}
