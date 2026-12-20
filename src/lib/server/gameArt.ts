import { dofindexMapImage } from '../gameImages.js';
import rawManifest from './dofindex-dungeons.json';

type RawDungeonArt = {
	mapId: number | null;
	key: { name: string; image: string | null } | null;
	monsters: { name: string; image: string | null }[];
};

export type DungeonArt = {
	mapUrl: string | null;
	key: { name: string; image: string } | null;
	monsters: { name: string; image: string }[];
};

// Instantané du 20/12/2026 des visuels de donjons de l’API Dofindex (cartes, clés et monstres).
// Les URLs d’images restent servies par api.dofindex.com et autorisées par la CSP.
const manifest = rawManifest as Record<string, RawDungeonArt>;

export function getDungeonMapUrl(encounterId: string): string | null {
	return dofindexMapImage(manifest[encounterId]?.mapId ?? null);
}

export function firstBossImagesByDungeon(dungeons: readonly { id: string; bosses: readonly { image: string | null }[] }[]): Record<string, string> {
	const images: Record<string, string> = {};
	for (const dungeon of dungeons) {
		const image = dungeon.bosses.find((boss) => boss.image)?.image;
		if (image) images[dungeon.id] = image;
	}
	return images;
}

export function getDungeonArt(encounterId: string): DungeonArt {
	const entry = manifest[encounterId];
	const key = entry?.key && entry.key.image ? { name: entry.key.name, image: entry.key.image } : null;
	const seen = new Set<string>();
	const monsters: { name: string; image: string }[] = [];
	for (const monster of entry?.monsters ?? []) {
		if (!monster.image || seen.has(monster.name)) continue;
		seen.add(monster.name);
		monsters.push({ name: monster.name, image: monster.image });
	}
	return {
		mapUrl: dofindexMapImage(entry?.mapId ?? null),
		key,
		monsters
	};
}
