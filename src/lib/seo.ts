export const SITE_URL = 'https://dofight.vercel.app';
export const SITE_NAME = 'Dofight';
export const OG_IMAGE_PATH = '/og-image.png';
export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;
export const OG_IMAGE_ALT = 'Dofight, bibliothèque communautaire de combats DOFUS';

export function truncateDescription(value: string, maxLength = 155) {
	const text = value.replace(/\s+/g, ' ').trim();
	if (text.length <= maxLength) return text;
	return text.slice(0, maxLength - 1).replace(/\s+\S*$/, '') + '…';
}
