export function safeNextPath(value: string | null | undefined, fallback = '/compte'): string {
	if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return fallback;
	return value;
}
