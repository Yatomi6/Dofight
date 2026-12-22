import { externalDomain } from './externalLink.js';
// Rendu Markdown complet et sûr (markdown-it, HTML brut désactivé) et timecodes cliquables.
import MarkdownIt, { type StateCore, type StateInline, type Token } from 'markdown-it';
import taskLists from 'markdown-it-task-lists';

export function parseTimecode(value: string): number | null {
	const match = value.trim().match(/^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})$/);
	if (!match) return null;
	const hours = match[1] ? Number(match[1]) : 0;
	const minutes = Number(match[2]);
	const seconds = Number(match[3]);
	if (!Number.isInteger(hours) || !Number.isInteger(minutes) || !Number.isInteger(seconds)) return null;
	if (minutes > 59 || seconds > 59) return null;
	const total = hours * 3600 + minutes * 60 + seconds;
	return total <= 86400 ? total : null;
}

export function parseMarkerTimecode(value: string): number | null {
	const trimmed = value.trim();
	if (/^\d+$/.test(trimmed)) {
		const seconds = Number(trimmed);
		return Number.isInteger(seconds) && seconds >= 0 && seconds <= 86400 ? seconds : null;
	}
	return parseTimecode(trimmed);
}

export function formatTimecode(totalSeconds: number): string {
	const safe = Math.max(0, Math.floor(totalSeconds));
	const hours = Math.floor(safe / 3600);
	const minutes = Math.floor((safe % 3600) / 60);
	const seconds = safe % 60;
	const pad = (value: number) => String(value).padStart(2, '0');
	return hours ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`;
}

const BARE_TIMECODE_GLOBAL = /(?<![\p{L}\p{N}_])((?:(?:\d{1,2}):)?\d{1,2}:\d{2})(?!\d)/gu;
const ALLOWED_IMAGE_SOURCE = /^(?:\/(?!\/)|https:\/\/api\.dofindex\.com\/|https:\/\/[a-z0-9-]+\.supabase\.co\/|http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?\/)/i;

function validateMarkdownLink(url: string) {
	const value = url.trim();
	// eslint-disable-next-line no-control-regex -- refus volontaire des caractères de contrôle dans les URL.
	if (!value || /[\u0000-\u001f\u007f]/.test(value)) return false;
	if (/^(https?:|mailto:)/i.test(value)) return true;
	return /^\/(?!\/)/.test(value) || value.startsWith('#');
}

function timestampToken(TokenConstructor: typeof Token, label: string, seconds: number, children?: Token[]) {
	const token = new TokenConstructor('timestamp', 'button', 0);
	token.content = label;
	token.meta = { seconds };
	if (children?.length) token.children = children;
	return token;
}

function labelTokens(state: StateInline, label: string) {
	const children: Token[] = [];
	state.md.inline.parse(label, state.md, state.env, children);
	if (children.some((child) => child.type === 'link_open' || child.type === 'image')) return null;
	return children;
}

function timestampLinkRule(state: StateInline, silent: boolean) {
	if (state.src.charCodeAt(state.pos) !== 0x5b || state.linkLevel > 0) return false;
	const labelEnd = state.md.helpers.parseLinkLabel(state, state.pos, true);
	if (labelEnd <= state.pos + 1) return false;
	let pos = labelEnd + 1;
	if (state.src.charCodeAt(pos) !== 0x28) return false; // (
	pos += 1;
	while (pos < state.posMax && /\s/.test(state.src[pos] ?? '')) pos += 1;
	const end = state.src.indexOf(')', pos);
	if (end < 0 || end > state.posMax) return false;
	const target = state.src.slice(pos, end).trim();
	const seconds = parseTimecode(target);
	if (seconds === null) return false;
	if (!silent) {
		const label = state.src.slice(state.pos + 1, labelEnd).trim() || target;
		const children = labelTokens(state, label) ?? undefined;
		const token = state.push('timestamp', 'button', 0);
		token.content = label;
		token.meta = { seconds };
		if (children?.length) token.children = children;
	}
	state.pos = end + 1;
	return true;
}

function splitBareTimecodes(TokenConstructor: typeof Token, text: string): Token[] | null {
	const tokens: Token[] = [];
	let last = 0;
	for (const match of text.matchAll(BARE_TIMECODE_GLOBAL)) {
		const value = match[1] ?? '';
		const index = match.index ?? 0;
		const seconds = parseTimecode(value);
		if (seconds === null) continue;
		if (index > last) {
			const before = new TokenConstructor('text', '', 0);
			before.content = text.slice(last, index);
			tokens.push(before);
		}
		tokens.push(timestampToken(TokenConstructor, value, seconds));
		last = index + value.length;
	}
	if (!tokens.length) return null;
	if (last < text.length) {
		const rest = new TokenConstructor('text', '', 0);
		rest.content = text.slice(last);
		tokens.push(rest);
	}
	return tokens;
}

function timecodeCoreRule(state: StateCore) {
	for (const blockToken of state.tokens) {
		if (blockToken.type !== 'inline' || !blockToken.children) continue;
		const next: Token[] = [];
		let linkDepth = 0;
		for (const child of blockToken.children) {
			if (child.type === 'link_open') linkDepth += 1;
			if (child.type === 'link_close') linkDepth = Math.max(0, linkDepth - 1);
			if (child.type !== 'text' || linkDepth > 0) {
				next.push(child);
				continue;
			}
			const split = splitBareTimecodes(state.Token, child.content);
			if (split) next.push(...split);
			else next.push(child);
		}
		blockToken.children = next;
	}
}

const markdown = new MarkdownIt({
	html: false,
	linkify: true,
	breaks: true,
	typographer: false
});

markdown.validateLink = validateMarkdownLink;
markdown.use(taskLists, { enabled: false, label: true });
markdown.inline.ruler.before('link', 'timestamp_link', timestampLinkRule);
markdown.core.ruler.after('inline', 'timecodes', timecodeCoreRule);

const headingTargets: Record<string, { tag: string; className: string }> = {
	h1: { tag: 'h3', className: 'md-heading md-h1' },
	h2: { tag: 'h4', className: 'md-heading md-h2' },
	h3: { tag: 'h5', className: 'md-heading md-h3' },
	h4: { tag: 'h6', className: 'md-heading md-h4' },
	h5: { tag: 'h6', className: 'md-heading md-h5' },
	h6: { tag: 'h6', className: 'md-heading md-h6' }
};

function headingLevelsRule(state: StateCore) {
	for (const token of state.tokens) {
		if (token.type !== 'heading_open' && token.type !== 'heading_close') continue;
		const target = headingTargets[token.tag];
		if (!target) continue;
		token.tag = target.tag;
		if (token.type === 'heading_open') token.attrJoin('class', target.className);
	}
}

markdown.core.ruler.after('inline', 'heading_levels', headingLevelsRule);
markdown.renderer.rules.table_open = () => '<div class="markdown-table-wrap"><table>\n';
markdown.renderer.rules.table_close = () => '</table></div>\n';
markdown.renderer.rules.timestamp = (tokens, idx, options, env, self) => {
	const token = tokens[idx];
	const seconds = Number(token?.meta?.seconds ?? 0);
	const label = token?.children?.length ? self.renderInline(token.children, options, env) : markdown.utils.escapeHtml(token?.content ?? '');
	return `<button type="button" class="timestamp-link" data-timestamp="${seconds}">${label}</button>`;
};

const defaultLinkOpen = markdown.renderer.rules.link_open;
markdown.renderer.rules.link_open = (tokens, idx, options, env, self) => {
	const token = tokens[idx];
	const href = token ? String(token.attrGet('href') ?? '') : '';
	if (token && !href.startsWith('#') && !/^\/(?![/\\])/.test(href) && !externalDomain(href)) {
		token.attrs = [];
		return '<a>';
	}
	if (token && externalDomain(href)) {
		const domain = externalDomain(href);
		for (let i = idx + 1; i < tokens.length; i++) {
			if (tokens[i].type === 'link_close') {
				tokens[i].meta = { domain };
				break;
			}
		}
		token.attrSet('target', '_blank');
		token.attrSet('rel', 'noopener noreferrer ugc nofollow');
	}
	return defaultLinkOpen ? defaultLinkOpen(tokens, idx, options, env, self) : self.renderToken(tokens, idx, options);
};

markdown.renderer.rules.link_close = (tokens, idx) => '</a>' + (tokens[idx].meta?.domain ? ' (' + markdown.utils.escapeHtml(String(tokens[idx].meta.domain)) + ')' : '');
const defaultImage = markdown.renderer.rules.image;
markdown.renderer.rules.image = (tokens, idx, options, env, self) => {
	const token = tokens[idx];
	const src = token ? String(token.attrGet('src') ?? '') : '';
	if (!token || !ALLOWED_IMAGE_SOURCE.test(src)) {
		const label = token?.children?.length ? self.renderInlineAsText(token.children, options, env) : (token?.content ?? '');
		if (externalDomain(src)) {
			return `<a class="markdown-image-link" href="${markdown.utils.escapeHtml(src)}" target="_blank" rel="noopener noreferrer ugc nofollow">${markdown.utils.escapeHtml(label || src)} ↗</a> (${markdown.utils.escapeHtml(externalDomain(src))})`;
		}
		return label ? markdown.utils.escapeHtml(label) : '';
	}
	token.attrSet('loading', 'lazy');
	token.attrSet('decoding', 'async');
	token.attrSet('referrerpolicy', 'no-referrer');
	return defaultImage ? defaultImage(tokens, idx, options, env, self) : self.renderToken(tokens, idx, options);
};

export function renderMarkdown(source: string): string {
	const normalized = String(source ?? '').replace(/\r\n?/g, '\n');
	return normalized.trim() ? markdown.render(normalized) : '';
}
