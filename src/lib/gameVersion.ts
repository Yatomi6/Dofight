import { z } from 'zod';

// Dernière version de DOFUS préremplie dans le formulaire, à actualiser à chaque nouvelle version du jeu.
export const LATEST_GAME_VERSION = '3.8.4.9';
export const GAME_VERSION_MAX_LENGTH = 30;
export const GAME_VERSION_PATTERN = '[0-9]+(\\.[0-9]+){0,3}';
const gameVersionRegex = new RegExp(`^${GAME_VERSION_PATTERN}$`);

export const gameVersionSchema = z.string().trim()
	.min(1)
	.max(GAME_VERSION_MAX_LENGTH)
	.regex(gameVersionRegex, 'Version du jeu invalide.');

export function normalizeGameVersionInput(value: string | null | undefined): string {
	return typeof value === 'string' ? value.trim().slice(0, GAME_VERSION_MAX_LENGTH) : '';
}

export function initialGameVersion(value?: string | null): string {
	const normalized = normalizeGameVersionInput(value);
	return gameVersionSchema.safeParse(normalized).success ? normalized : LATEST_GAME_VERSION;
}
