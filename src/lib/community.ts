export const SCREENSHOT_BUCKET = 'fight-screenshots';
export const MAX_SCREENSHOTS_PER_FIGHT = 6;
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
	created_at: string;
};

export type FightTimestamp = {
	id: string;
	fight_id: string;
	author_id: string | null;
	author_name: string | null;
	label: string;
	seconds: number;
	created_at: string;
};

export function screenshotMime(value: string): ScreenshotMime | null {
	return (SCREENSHOT_MIME_TYPES as readonly string[]).includes(value) ? value as ScreenshotMime : null;
}
