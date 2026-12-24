export type ServerErrorKind = 'app' | 'framework' | 'validation' | 'unknown';

export type ServerErrorSummary = {
	status: number;
	detail: unknown;
};

export type ServerErrorInput = {
	status: number;
	method: string;
	path: string;
	operation?: 'suppression' | 'publication' | 'connexion' | 'quota' | 'stockage';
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

const ALERT_WINDOW_MS = 60_000;
const defaultThrottles = new Map<string, AlertThrottle>();
export function incidentOperation(route: string | null, params: URLSearchParams, status: number): ServerErrorInput['operation'] {
	if (status === 429) return 'quota';
	if (route === '/auth/callback') return 'connexion';
	if (route === '/publier' || route === '/compte/combats/[id]') return 'publication';
	if (route === '/api/captures/[id]' || params.has('/moderateCapture') || params.has('/removeScreenshot')) return 'stockage';
	if (params.has('/deleteAccount') || params.has('/deletePublication') || params.has('/deleteFight')) return 'suppression';
	return undefined;
}

export function serverErrorMessage(error: unknown): string {
	return error instanceof TypeError ? 'Erreur de type' : 'Erreur serveur';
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
	const method = /^(get|post|patch|put|delete|head|options)$/i.test(input.method) ? input.method.toUpperCase() : 'AUTRE';
	console.error(
		JSON.stringify({
			source: 'dofight',
			level: 'error',
			timestamp,
			status: input.status,
			method,
			routeId: input.routeId,
			operation: input.operation,
			message
		})
	);
	const webhookUrl = (options.webhookUrl ?? '').trim();
	if (!/^https:\/\//i.test(webhookUrl)) return;
	const group = input.operation ?? 'serveur';
	const throttle = options.throttle ?? defaultThrottles.get(group) ?? { lastAlertAt: 0 };
	if (!options.throttle) defaultThrottles.set(group, throttle);
	const nowMs = current.getTime();
	if (nowMs - throttle.lastAlertAt < (options.alertWindowMs ?? ALERT_WINDOW_MS)) return;
	throttle.lastAlertAt = nowMs;
	const content = `[Dofight] ${input.status} ${method} ${input.routeId ?? 'route inconnue'} — ${input.operation ?? message}`.slice(0, 1900);
	const isNtfy = (() => {
		try {
			return new URL(webhookUrl).hostname === 'ntfy.sh';
		} catch {
			return false;
		}
	})();
	const request: RequestInit = isNtfy
		? {
				method: 'POST',
				headers: { 'content-type': 'text/plain; charset=utf-8', Title: 'Dofight alerte serveur', Priority: 'high', Tags: 'warning' },
				body: content,
				signal: AbortSignal.timeout(3000)
			}
		: {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ content, allowed_mentions: { parse: [] } }),
				signal: AbortSignal.timeout(3000)
			};
	try {
		const response = await (options.fetchImpl ?? fetch)(webhookUrl, request);
		if (!response.ok) console.warn('Alerte d’erreur refusée :', response.status);
	} catch {
		console.warn('Alerte d’erreur non envoyée :', 'échec réseau');
	}
}
