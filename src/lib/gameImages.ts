export const DOFINDEX_ORIGIN = 'https://api.dofindex.com';

const CLASS_HEAD_PATTERN = /^https:\/\/api\.dofindex\.com\/images\/classes\/2x\/Head_(\d+)\.png$/i;

// L’API Dofindex fournit le corps complet d’une classe à partir de son identifiant de breed
// (Head_80.png = Iop, breed 8 ; Body_81.png = Iop féminin).
export function classCharacterImage(headImage: string | null | undefined, gender: 0 | 1 = 1): string | null {
	const match = headImage ? CLASS_HEAD_PATTERN.exec(headImage) : null;
	if (!match) return null;
	const suffix = Number(match[1]);
	if (!Number.isInteger(suffix) || suffix < 10 || suffix % 10 !== 0) return null;
	const breed = suffix / 10;
	return `${DOFINDEX_ORIGIN}/images/characters/2x/Body_${breed * 10 + gender}.png`;
}

export function dofindexMapImage(mapId: number | null | undefined): string | null {
	if (!mapId || !Number.isInteger(mapId) || mapId <= 0) return null;
	return `${DOFINDEX_ORIGIN}/render/map/${mapId}-640.webp`;
}
