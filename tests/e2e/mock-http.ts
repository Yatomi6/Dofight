import type { IncomingMessage, ServerResponse } from 'node:http';

export function parseInList(raw: string) {
	const match = raw.match(/^in\.\((.*)\)$/);
	if (!match) return [];
	return match[1].split(',').map((value) => value.trim().replace(/^"|"$/g, ''));
}

function parseContainsList(raw: string) {
	if (!raw.startsWith('cs.')) return [];
	let text = raw.slice(3);
	if (text.startsWith('{') && text.endsWith('}')) text = text.slice(1, -1);
	if (!text) return [];
	return (text.match(/"[^"]*"|[^,]+/g) ?? []).map((value) => value.trim().replace(/^"|"$/g, ''));
}

function patternToRegex(pattern: string) {
	const escaped = pattern
		.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
		.replace(/%/g, '.*')
		.replace(/_/g, '.');
	return new RegExp(`^${escaped}$`, 'i');
}

export function filterRows(rows: Record<string, unknown>[], params: URLSearchParams) {
	let filtered = rows;
	for (const [key, raw] of params.entries()) {
		if (['select', 'order', 'offset', 'limit', 'columns', 'on_conflict'].includes(key)) continue;
		if (raw.startsWith('eq.')) {
			const value = raw.slice(3);
			filtered = filtered.filter((row) => String(row[key] ?? '') === value);
		} else if (raw.startsWith('ilike.')) {
			const regex = patternToRegex(raw.slice(6));
			filtered = filtered.filter((row) => regex.test(String(row[key] ?? '')));
		} else if (raw.startsWith('in.(')) {
			const values = parseInList(raw);
			filtered = filtered.filter((row) => values.includes(String(row[key] ?? '')));
		} else if (raw.startsWith('cs.')) {
			const rawValue = raw.slice(3);
			let jsonValue: unknown = null;
			if (rawValue.startsWith('[') || rawValue.startsWith('{')) {
				try {
					jsonValue = JSON.parse(rawValue);
				} catch {
					jsonValue = null;
				}
			}
			if (jsonValue !== null) {
				const wanted = Array.isArray(jsonValue) ? jsonValue : [jsonValue];
				filtered = filtered.filter((row) => {
					const list = Array.isArray(row[key]) ? (row[key] as unknown[]) : [];
					return wanted.every((item) =>
						list.some((entry) => {
							if (item && typeof item === 'object' && entry && typeof entry === 'object') {
								return Object.entries(item as Record<string, unknown>).every(([field, expected]) => (entry as Record<string, unknown>)[field] === expected);
							}
							return entry === item;
						})
					);
				});
			} else {
				const values = parseContainsList(raw);
				filtered = filtered.filter((row) => {
					const list = Array.isArray(row[key]) ? (row[key] as string[]) : [];
					return values.every((value) => list.includes(value));
				});
			}
		} else if (raw.startsWith('gte.')) {
			const value = Number(raw.slice(4));
			filtered = filtered.filter((row) => Number(row[key]) >= value);
		} else if (raw.startsWith('lte.')) {
			const value = Number(raw.slice(4));
			filtered = filtered.filter((row) => Number(row[key]) <= value);
		} else if (raw === 'is.null') {
			filtered = filtered.filter((row) => row[key] === null || row[key] === undefined);
		}
	}
	return filtered;
}

function compareValues(left: unknown, right: unknown, column: string) {
	if (typeof left === 'number' && typeof right === 'number') return left - right;
	const leftText = String(left ?? '');
	const rightText = String(right ?? '');
	if (column === 'name' || column === 'title') return leftText.localeCompare(rightText, 'fr');
	return leftText < rightText ? -1 : leftText > rightText ? 1 : 0;
}

function sortRows(rows: Record<string, unknown>[], params: URLSearchParams) {
	const orders = params
		.getAll('order')
		.flatMap((value) => value.split(','))
		.map((part) => {
			const [column, ...options] = part.split('.');
			return { column: column ?? '', descending: options.includes('desc') };
		})
		.filter((entry) => entry.column);
	if (!orders.length) return rows;
	return [...rows].sort((left, right) => {
		for (const order of orders) {
			const difference = compareValues(left[order.column], right[order.column], order.column);
			if (difference) return order.descending ? -difference : difference;
		}
		return 0;
	});
}

function sliceRows(rows: Record<string, unknown>[], params: URLSearchParams) {
	const offset = Math.max(0, Number(params.get('offset') ?? 0) || 0);
	const limitRaw = params.get('limit');
	const limit = limitRaw === null ? rows.length : Math.max(0, Number(limitRaw) || 0);
	return { rows: rows.slice(offset, offset + limit), offset, total: rows.length };
}

export async function readJson(request: IncomingMessage): Promise<Record<string, unknown>> {
	const chunks: Buffer[] = [];
	for await (const chunk of request) chunks.push(Buffer.from(chunk));
	const raw = Buffer.concat(chunks).toString('utf8');
	if (!raw) return {};
	try {
		const parsed = JSON.parse(raw);
		return parsed && typeof parsed === 'object' ? parsed : {};
	} catch {
		return {};
	}
}

export function send(response: ServerResponse, status: number, payload?: unknown) {
	if (status === 204 || payload === undefined) {
		response.writeHead(status);
		response.end();
		return;
	}
	const body = JSON.stringify(payload);
	response.writeHead(status, {
		'content-type': 'application/json; charset=utf-8',
		'content-length': Buffer.byteLength(body)
	});
	response.end(body);
}

export function sendRows(response: ServerResponse, request: IncomingMessage, rows: Record<string, unknown>[], total: number, offset = 0) {
	const prefer = new Headers(request.headers).get('prefer') ?? '';
	if (prefer.includes('count=exact')) {
		const range = rows.length ? `${offset}-${offset + rows.length - 1}/${total}` : `*/${total}`;
		response.setHeader('content-range', range);
	}
	send(response, 200, rows);
}

export async function readTableRows(request: IncomingMessage, response: ServerResponse, rows: Record<string, unknown>[], params: URLSearchParams) {
	const filtered = filterRows(rows, params);
	const sorted = sortRows(filtered, params);
	const { rows: pageRows, offset, total } = sliceRows(sorted, params);
	sendRows(response, request, pageRows, total, offset);
}
