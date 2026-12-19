// Rendu Markdown sûr (sans HTML brut) et repérage des timecodes pour la vidéo.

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

export function escapeHtml(value: string) {
	return value
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

function timestampButton(label: string, seconds: number) {
	return `<button type="button" class="timestamp-link" data-timestamp="${seconds}">${escapeHtml(label)}</button>`;
}

function renderInline(raw: string): string {
	let output = '';
	let index = 0;
	while (index < raw.length) {
		const rest = raw.slice(index);
		if (raw[index] === '`') {
			const end = raw.indexOf('`', index + 1);
			if (end > index + 1) {
				output += `<code>${escapeHtml(raw.slice(index + 1, end))}</code>`;
				index = end + 1;
				continue;
			}
		}
		if (raw[index] === '[') {
			const close = raw.indexOf(']', index + 1);
			if (close > index + 1 && raw[close + 1] === '(') {
				const end = raw.indexOf(')', close + 2);
				if (end > close + 2) {
					const label = raw.slice(index + 1, close);
					const target = raw.slice(close + 2, end).trim();
					const seconds = parseTimecode(target);
					if (seconds !== null) {
						output += timestampButton(label || target, seconds);
						index = end + 1;
						continue;
					}
					if (/^https?:\/\//i.test(target)) {
						output += `<a href="${escapeHtml(target)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label || target)}</a>`;
						index = end + 1;
						continue;
					}
				}
			}
		}
		if (rest.startsWith('**') || rest.startsWith('__')) {
			const marker = rest.slice(0, 2);
			const end = raw.indexOf(marker, index + 2);
			if (end > index + 2) {
				output += `<strong>${renderInline(raw.slice(index + 2, end))}</strong>`;
				index = end + 2;
				continue;
			}
		}
		if ((raw[index] === '*' || raw[index] === '_') && raw[index + 1] && !/\s/.test(raw[index + 1])) {
			const end = raw.indexOf(raw[index], index + 1);
			if (end > index + 1) {
				output += `<em>${renderInline(raw.slice(index + 1, end))}</em>`;
				index = end + 1;
				continue;
			}
		}
		const timeMatch = rest.match(/^(?:\d{1,2}:)?\d{1,2}:\d{2}(?!\d)/);
		if (timeMatch && (index === 0 || !/[\p{L}\p{N}_]/u.test(raw[index - 1]))) {
			const seconds = parseTimecode(timeMatch[0]);
			if (seconds !== null) {
				output += timestampButton(timeMatch[0], seconds);
				index += timeMatch[0].length;
				continue;
			}
		}
		output += escapeHtml(raw[index]);
		index += 1;
	}
	return output;
}

function renderLine(line: string) {
	return renderInline(line).replace(/\s{2,}$/g, '') || '<br>';
}

function renderParagraph(lines: string[], inList: boolean) {
	if (!lines.length) return '';
	const content = lines.map((line) => renderInline(line)).join('<br>');
	return inList ? content : `<p>${content || '<br>'}</p>`;
}

export function renderMarkdown(source: string): string {
	const normalized = String(source ?? '').replace(/\r\n?/g, '\n');
	const lines = normalized.split('\n');
	const blocks: string[] = [];
	let paragraph: string[] = [];
	let listType: 'ul' | 'ol' | null = null;
	let listItems: string[] = [];
	let codeLines: string[] | null = null;

	const flushParagraph = () => {
		if (!paragraph.length) return;
		blocks.push(renderParagraph(paragraph, false));
		paragraph = [];
	};
	const flushList = () => {
		if (!listType || !listItems.length) {
			listType = null;
			listItems = [];
			return;
		}
		blocks.push(`<${listType}>${listItems.map((item) => `<li>${renderInline(item)}</li>`).join('')}</${listType}>`);
		listType = null;
		listItems = [];
	};
	const flushAll = () => {
		flushParagraph();
		flushList();
	};

	for (const line of lines) {
		if (codeLines) {
			if (/^```/.test(line.trim())) {
				blocks.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
				codeLines = null;
			} else {
				codeLines.push(line);
			}
			continue;
		}
		if (/^```/.test(line.trim())) {
			flushAll();
			codeLines = [];
			continue;
		}
		const trimmed = line.trim();
		if (!trimmed) {
			flushAll();
			continue;
		}
		const heading = trimmed.match(/^(#{1,3})\s+(.+)$/);
		if (heading) {
			flushAll();
			const level = Math.min(5, heading[1].length + 2);
			blocks.push(`<h${level}>${renderInline(heading[2])}</h${level}>`);
			continue;
		}
		if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
			flushAll();
			blocks.push('<hr>');
			continue;
		}
		const quote = trimmed.match(/^>\s?(.*)$/);
		if (quote) {
			flushAll();
			blocks.push(`<blockquote><p>${renderInline(quote[1])}</p></blockquote>`);
			continue;
		}
		const unordered = trimmed.match(/^[-*]\s+(.+)$/);
		if (unordered) {
			flushParagraph();
			if (listType !== 'ul') {
				flushList();
				listType = 'ul';
			}
			listItems.push(unordered[1]);
			continue;
		}
		const ordered = trimmed.match(/^\d+[.)]\s+(.+)$/);
		if (ordered) {
			flushParagraph();
			if (listType !== 'ol') {
				flushList();
				listType = 'ol';
			}
			listItems.push(ordered[1]);
			continue;
		}
		if (listType) flushList();
		paragraph.push(line);
	}
	if (codeLines) blocks.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
	flushAll();
	return blocks.join('\n');
}
