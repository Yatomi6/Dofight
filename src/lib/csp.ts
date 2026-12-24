// Listes blanches des hôtes publicitaires : source unique pour la validation admin et la CSP.
// Toute nouvelle régie doit être ajoutée ici avant de pouvoir être utilisée.
export const BASE_IMAGE_HOSTS = ['api.dofindex.com', 'cdn.discordapp.com', '*.googleusercontent.com', '*.supabase.co'];
export const SUPPORT_FRAME_HOSTS = ['googleads.g.doubleclick.net', 'tpc.googlesyndication.com', 'pagead2.googlesyndication.com', 'fundingchoicesmessages.google.com', '*.googlesyndication.com', '*.doubleclick.net', '*.google.com'];
export const SUPPORT_IMAGE_HOSTS = [...BASE_IMAGE_HOSTS, '*.googlesyndication.com', '*.doubleclick.net', '*.gstatic.com', '*.google.com'];

const toHttpsSources = (hosts: readonly string[]) => hosts.map((host) => `https://${host}`);
const GOOGLE_ADS_EXTRA_HOSTS = SUPPORT_IMAGE_HOSTS.filter((host) => !BASE_IMAGE_HOSTS.includes(host));

export const GOOGLE_ADS_SCRIPT_SOURCES = ['https://pagead2.googlesyndication.com', 'https://*.googlesyndication.com', 'https://adservice.google.com', 'https://*.doubleclick.net', 'https://fundingchoicesmessages.google.com'];
export const GOOGLE_ADS_FRAME_SOURCES = toHttpsSources(SUPPORT_FRAME_HOSTS);
export const GOOGLE_ADS_IMAGE_SOURCES = toHttpsSources(GOOGLE_ADS_EXTRA_HOSTS);
export const GOOGLE_ADS_CONNECT_SOURCES = [...new Set([...GOOGLE_ADS_SCRIPT_SOURCES, ...toHttpsSources(GOOGLE_ADS_EXTRA_HOSTS)])];

export function hostMatchesAllowlist(hostname: string, allowlist: readonly string[]): boolean {
	const host = hostname.toLowerCase();
	return allowlist.some((entry) => {
		const pattern = entry.toLowerCase();
		return pattern.startsWith('*.') ? host.endsWith(pattern.slice(1)) : host === pattern;
	});
}

export function sourceUrlMatchesHosts(value: string, allowlist: readonly string[]): boolean {
	let url: URL;
	try {
		url = new URL(value);
	} catch {
		return false;
	}
	return url.protocol === 'https:' && !url.username && !url.password && hostMatchesAllowlist(url.hostname, allowlist);
}

// Empreintes exactes des seuls attributs inline générés par SvelteKit / Svelte 5 :
// - #svelte-announcer (région d’accessibilité) ;
// - this.__e=event (rejeu d’événements SSR avant hydratation).
// Elles nécessitent 'unsafe-hashes' (CSP3) mais jamais 'unsafe-inline'.
const KIT_ANNOUNCER_STYLE_HASH = 'sha256-S8qMpvofolR8Mpjy4kQvEm7m1q8clzU4dfDH0AmvZjo=';
const SVELTE_EVENT_REPLAY_HASH = 'sha256-7dQwUgLau1NFCCGjfn9FsYptB6ZtWxJin6VohGIu20I=';

export const BASE_CSP_DIRECTIVES = {
	'default-src': ['self'],
	'base-uri': ['self'],
	'object-src': ['none'],
	'frame-ancestors': ['none'],
	'form-action': ['self', 'https://*.supabase.co', 'https://discord.com', 'https://accounts.google.com'],
	'img-src': ['self', 'data:', 'blob:', ...toHttpsSources(BASE_IMAGE_HOSTS)],
	'media-src': ['self', 'https:'],
	'frame-src': ['https://www.youtube-nocookie.com', 'https://www.dailymotion.com', 'https://geo.dailymotion.com'],
	'style-src': ['self'],
	'style-src-attr': ['unsafe-hashes', KIT_ANNOUNCER_STYLE_HASH],
	'script-src': ['self'],
	'script-src-attr': ['unsafe-hashes', SVELTE_EVENT_REPLAY_HASH],
	'connect-src': ['self', 'https://*.supabase.co', 'wss://*.supabase.co'],
	'font-src': ['self']
} satisfies Record<string, string[] | boolean>;

export type CspExtraOptions = { localSupabase?: boolean; dev?: boolean; https?: boolean };

function isSupportPage(pathname: string): boolean {
	return pathname === '/soutenir' || pathname.startsWith('/soutenir/');
}

export function extraCspDirectives(pathname: string, options: CspExtraOptions = {}): Record<string, string[]> {
	const extras: Record<string, string[]> = {};
	const add = (directive: string, sources: readonly string[]) => {
		const current = extras[directive] ?? [];
		for (const source of sources) if (!current.includes(source)) current.push(source);
		extras[directive] = current;
	};
	if (isSupportPage(pathname)) {
		add('img-src', GOOGLE_ADS_IMAGE_SOURCES);
		add('frame-src', GOOGLE_ADS_FRAME_SOURCES);
		add('script-src', GOOGLE_ADS_SCRIPT_SOURCES);
		add('connect-src', GOOGLE_ADS_CONNECT_SOURCES);
	}
	if (options.localSupabase) {
		add('form-action', ['http://127.0.0.1:*', 'http://localhost:*']);
		add('img-src', ['http://127.0.0.1:*', 'http://localhost:*']);
		add('connect-src', ['http://127.0.0.1:*', 'http://localhost:*']);
	}
	if (options.dev) add('connect-src', ['ws:']);
	return extras;
}

const KEYWORD_SOURCES = new Set(['self', 'none', 'unsafe-inline', 'unsafe-eval', 'strict-dynamic', 'unsafe-hashes', 'report-sample', 'wasm-unsafe-eval']);

function renderSource(source: string): string {
	if (KEYWORD_SOURCES.has(source) || /^(?:nonce|sha(?:256|384|512))-/.test(source)) return `'${source}'`;
	return source;
}

function serializeDirectives(directives: Map<string, string[] | true>): string {
	const parts: string[] = [];
	for (const [directive, value] of directives) {
		if (value === true) parts.push(directive);
		else parts.push(`${directive} ${value.map(renderSource).join(' ')}`.trim());
	}
	return parts.join('; ');
}

function mergeDirectives(target: Map<string, string[] | true>, extras: Record<string, string[]>) {
	for (const [directive, sources] of Object.entries(extras)) {
		const current = target.get(directive);
		if (current === true) continue;
		const merged = current ? [...current] : [];
		for (const source of sources) {
			const rendered = renderSource(source);
			if (!merged.includes(source) && !merged.includes(rendered)) merged.push(source);
		}
		target.set(directive, merged);
	}
}

function wantsUpgrade(options: CspExtraOptions): boolean {
	return options.https !== false && !options.localSupabase && !options.dev;
}

function applyRouteExtras(directives: Map<string, string[] | true>, pathname: string, options: CspExtraOptions): string {
	if (wantsUpgrade(options)) {
		if (!directives.has('upgrade-insecure-requests')) directives.set('upgrade-insecure-requests', true);
	} else {
		directives.delete('upgrade-insecure-requests');
	}
	mergeDirectives(directives, extraCspDirectives(pathname, options));
	return serializeDirectives(directives);
}

// Politique de repli pour les réponses qui ne passent pas par le rendu HTML de SvelteKit.
export function buildContentSecurityPolicy(pathname: string, options: CspExtraOptions = {}): string {
	const directives = new Map<string, string[] | true>();
	for (const [directive, value] of Object.entries(BASE_CSP_DIRECTIVES)) {
		if (Array.isArray(value)) directives.set(directive, [...value]);
		else if (typeof value === 'boolean' && value) directives.set(directive, true);
	}
	return applyRouteExtras(directives, pathname, options);
}

// Ajoute les sources propres à la route (publicités sur /soutenir, Supabase local, HMR)
// au header CSP généré par SvelteKit sans retirer ses nonces.
export function extendContentSecurityPolicy(header: string, pathname: string, options: CspExtraOptions = {}): string {
	const directives = new Map<string, string[] | true>();
	for (const part of header.split(';')) {
		const tokens = part.trim().split(/\s+/).filter(Boolean);
		if (!tokens.length) continue;
		const [directive, ...sources] = tokens;
		directives.set(directive, sources.length ? sources : true);
	}
	return applyRouteExtras(directives, pathname, options);
}
