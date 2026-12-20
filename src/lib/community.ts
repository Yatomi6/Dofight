export const SCREENSHOT_BUCKET = 'fight-screenshots';
export const MAX_SCREENSHOTS_PER_FIGHT = 6;
// Miroir des limites du trigger SQL limit_fight_timestamps (20 par combat, 100 par jour).
export { MAX_TIMESTAMPS_PER_DAY, MAX_TIMESTAMPS_PER_FIGHT } from './limits.js';
export const MAX_SCREENSHOT_BYTES = 5 * 1024 * 1024;
export const SCREENSHOT_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export type ScreenshotMime = (typeof SCREENSHOT_MIME_TYPES)[number];
export const screenshotExtensions: Record<ScreenshotMime, string> = {
	'image/png': 'png',
	'image/jpeg': 'jpg',
	'image/webp': 'webp'
};

export const screenshotKinds = ['fin_combat', 'autre'] as const;
export type ScreenshotKind = (typeof screenshotKinds)[number];

export type FightScreenshot = {
	id: string;
	kind: ScreenshotKind;
	caption: string;
	url: string;
	position: number;
	created_at: string;
};

export const timestampStatuses = ['pending', 'approved'] as const;
export type TimestampStatus = (typeof timestampStatuses)[number];
export const TIMESTAMP_TITLE_PRESETS = ['Tours de jeu', 'Phase du boss', 'Placement', 'Erreur', 'Fin du combat'] as const;
export const TIMESTAMP_LABEL_PRESETS = ['Tour 1', 'Tour 2', 'Phase 1', 'Phase 2', 'Boss', 'Fin du combat'] as const;

export type FightTimestamp = {
	id: string;
	fight_id: string;
	author_id: string | null;
	author_name: string | null;
	author_avatar_url: string | null;
	title: string;
	label: string;
	seconds: number;
	status: TimestampStatus;
	created_at: string;
};

export type FightTimestampGroup = {
	title: string;
	items: FightTimestamp[];
};

export function groupApprovedTimestamps(timestamps: readonly FightTimestamp[]): FightTimestampGroup[] {
	const groups = new Map<string, FightTimestamp[]>();
	for (const marker of timestamps) {
		if (marker.status !== 'approved') continue;
		const items = groups.get(marker.title);
		if (items) items.push(marker);
		else groups.set(marker.title, [marker]);
	}
	return [...groups.entries()].map(([title, items]) => ({ title, items }));
}

export function lastTimestampTitle(timestamps: readonly Pick<FightTimestamp, 'author_id' | 'title' | 'created_at'>[], userId: string | null): string {
	const own = userId ? timestamps.filter((marker) => marker.author_id === userId) : [];
	const pool = own.length ? own : timestamps;
	let latest: (typeof timestamps)[number] | undefined;
	for (const marker of pool) {
		if (!latest || marker.created_at >= latest.created_at) latest = marker;
	}
	return latest?.title ?? '';
}

export function screenshotMime(value: string): ScreenshotMime | null {
	return (SCREENSHOT_MIME_TYPES as readonly string[]).includes(value) ? (value as ScreenshotMime) : null;
}
