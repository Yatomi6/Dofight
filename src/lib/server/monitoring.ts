export type ServerErrorKind = 'app' | 'framework' | 'validation' | 'unknown';

export type ServerErrorSummary = {
	status: number;
	detail: unknown;
};

export type ServerErrorInput = {
	status: number;
	method: string;
	path: string;
	routeId: string | null;
	error: unknown;
};

export type AlertThrottle = { lastAlertAt: number };

export type ServerErrorOptions = {
	webhookUrl?: string | null;
	fetchImpl?: typeof fetch;
	now?: () => Date;
	throttle?: AlertThrottle;
	alertWindowMs?: number;
};

const MAX_MESSAGE_LENGTH = 500;
const ALERT_WINDOW_MS = 60_000;
const defaultThrottle: AlertThrottle = { lastAlertAt: 0 };

export function serverErrorMessage(error: unknown): string {
	const message = error instanceof Error ? error.message || error.name : typeof error === 'string' ? error : '';
	return (message || 'Erreur inconnue').slice(0, MAX_MESSAGE_LENGTH);
}

export function serverErrorSummary(kind: ServerErrorKind, error: unknown): ServerErrorSummary | null {
	if (kind === 'validation') return null;
	if (kind === 'app' || kind === 'framework') {
		const candidate = (error ?? {}) as { status?: unknown; message?: unknown };
		const status = typeof candidate.status === 'number' ? candidate.status : 500;
		if (status < 500) return null;
		return { status, detail: typeof candidate.message === 'string' ? candidate.message : error };
	}
	return { status: 500, detail: error };
}

export async function reportServerError(input: ServerErrorInput, options: ServerErrorOptions = {}): Promise<void> {
	const current = options.now?.() ?? new Date();
	const timestamp = current.toISOString();
	const message = serverErrorMessage(input.error);
	const method = input.method.toUpperCase();
	console.error(
		JSON.stringify({
			source: 'dofight',
			level: 'error',
			timestamp,
			status: input.status,
			method,
			path: input.path,
			routeId: input.routeId,
			message
		})
	);
	const webhookUrl = (options.webhookUrl ?? '').trim();
	if (!/^https:\/\//i.test(webhookUrl)) return;
	const throttle = options.throttle ?? defaultThrottle;
	const nowMs = current.getTime();
	if (nowMs - throttle.lastAlertAt < (options.alertWindowMs ?? ALERT_WINDOW_MS)) return;
	throttle.lastAlertAt = nowMs;
	const content = `[Dofight] ${input.status} ${method} ${input.path}${input.routeId ? ` (${input.routeId})` : ''} — ${message}`.slice(0, 1900);
	try {
		const response = await (options.fetchImpl ?? fetch)(webhookUrl, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ content, allowed_mentions: { parse: [] } }),
			signal: AbortSignal.timeout(3000)
		});
		if (!response.ok) console.warn('Alerte d’erreur refusée :', response.status);
	} catch (failure) {
		console.warn('Alerte d’erreur non envoyée :', failure instanceof Error ? failure.message : 'échec réseau');
	}
}
