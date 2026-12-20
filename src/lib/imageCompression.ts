import { MAX_SCREENSHOT_BYTES, SCREENSHOT_MIME_TYPES } from './community.js';

export const SCREENSHOT_MAX_DIMENSION = 2560;
export const SCREENSHOT_TARGET_BYTES = 1_500_000;
export const SCREENSHOT_MAX_TOTAL_BYTES = 3_500_000;
export const SCREENSHOT_MIN_TARGET_BYTES = 200_000;
export const SCREENSHOT_MAX_INPUT_BYTES = 30 * 1024 * 1024;
const QUALITY_STEPS = [0.9, 0.82, 0.74, 0.66, 0.58];

export function screenshotTargetBytes(count: number, queuedBytes = 0) {
	const remaining = Math.max(SCREENSHOT_MIN_TARGET_BYTES, SCREENSHOT_MAX_TOTAL_BYTES - Math.max(0, queuedBytes));
	return Math.max(SCREENSHOT_MIN_TARGET_BYTES, Math.min(SCREENSHOT_TARGET_BYTES, Math.floor(remaining / Math.max(1, count))));
}

export type CompressedScreenshot = {
	file: File;
	originalSize: number;
	size: number;
	optimized: boolean;
	width: number;
	height: number;
};

export function replaceImageExtension(name: string, extension = 'webp') {
	const base = name.replace(/\.[^./\\]+$/, '') || 'capture';
	return `${base}.${extension}`;
}

export function formatImageSize(bytes: number) {
	if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`;
	if (bytes >= 1024) return `${Math.round(bytes / 1024)} Ko`;
	return `${bytes} o`;
}

async function decodeImage(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void }> {
	if (typeof createImageBitmap === 'function') {
		try {
			const bitmap = await createImageBitmap(file);
			return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
		} catch {
			// Repli sur l’élément Image ci-dessous.
		}
	}
	const url = URL.createObjectURL(file);
	try {
		const image = new Image();
		image.decoding = 'async';
		await new Promise<void>((resolve, reject) => {
			image.onload = () => resolve();
			image.onerror = () => reject(new Error('decode'));
			image.src = url;
		});
		return {
			source: image,
			width: image.naturalWidth,
			height: image.naturalHeight,
			close: () => URL.revokeObjectURL(url)
		};
	} catch {
		URL.revokeObjectURL(url);
		throw new Error('Impossible de lire cette image.');
	}
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
	return new Promise<Blob | null>((resolve) => {
		canvas.toBlob((blob) => resolve(blob), type, quality);
	});
}

export async function compressScreenshot(file: File, options: { targetBytes?: number } = {}): Promise<CompressedScreenshot> {
	const targetBytes = Math.max(SCREENSHOT_MIN_TARGET_BYTES, Math.min(SCREENSHOT_TARGET_BYTES, Math.floor(options.targetBytes ?? SCREENSHOT_TARGET_BYTES)));
	if (!(SCREENSHOT_MIME_TYPES as readonly string[]).includes(file.type)) {
		throw new Error('Formats acceptés : PNG, JPEG ou WebP.');
	}
	if (file.size <= 0) throw new Error('Une capture envoyée est vide.');
	if (file.size > SCREENSHOT_MAX_INPUT_BYTES) throw new Error('Chaque image doit faire moins de 30 Mo avant optimisation.');

	const decoded = await decodeImage(file);
	const originalWidth = decoded.width;
	const originalHeight = decoded.height;
	const scale = Math.min(1, SCREENSHOT_MAX_DIMENSION / Math.max(originalWidth, originalHeight));
	let width = Math.max(1, Math.round(originalWidth * scale));
	let height = Math.max(1, Math.round(originalHeight * scale));
	let best: Blob | null = null;
	let bestWidth = width;
	let bestHeight = height;
	let webpSupported = true;

	try {
		for (let resizeAttempt = 0; resizeAttempt < 4 && webpSupported; resizeAttempt += 1) {
			const canvas = document.createElement('canvas');
			canvas.width = width;
			canvas.height = height;
			const context = canvas.getContext('2d');
			if (!context) throw new Error('Impossible de préparer cette image.');
			context.imageSmoothingEnabled = true;
			context.imageSmoothingQuality = 'high';
			context.drawImage(decoded.source, 0, 0, width, height);
			for (const quality of QUALITY_STEPS) {
				const blob = await canvasToBlob(canvas, 'image/webp', quality);
				if (!blob || blob.type !== 'image/webp') {
					webpSupported = false;
					break;
				}
				if (!best || blob.size < best.size) {
					best = blob;
					bestWidth = width;
					bestHeight = height;
				}
				if (blob.size <= targetBytes) break;
			}
			if (!best || best.size <= targetBytes || Math.max(width, height) <= 640) break;
			width = Math.max(1, Math.round(width * 0.8));
			height = Math.max(1, Math.round(height * 0.8));
		}
	} finally {
		decoded.close();
	}

	if (!webpSupported || !best || best.type !== 'image/webp') {
		if (file.size > MAX_SCREENSHOT_BYTES) throw new Error('Chaque capture doit faire moins de 5 Mo.');
		return {
			file,
			originalSize: file.size,
			size: file.size,
			optimized: false,
			width: originalWidth,
			height: originalHeight
		};
	}
	if (best.size > MAX_SCREENSHOT_BYTES) {
		throw new Error('Cette capture reste trop lourde après optimisation (5 Mo maximum).');
	}
	if (best.size >= file.size) {
		return {
			file,
			originalSize: file.size,
			size: file.size,
			optimized: false,
			width: originalWidth,
			height: originalHeight
		};
	}
	const optimizedFile = new File([best], replaceImageExtension(file.name), {
		type: 'image/webp',
		lastModified: Date.now()
	});
	return {
		file: optimizedFile,
		originalSize: file.size,
		size: best.size,
		optimized: true,
		width: bestWidth,
		height: bestHeight
	};
}
