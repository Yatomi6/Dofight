import { describe, expect, it } from 'vitest';
import { readScreenshotForm } from '../../src/lib/server/publication.js';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
const pngFile = (name = 'fin.png') => new File([PNG], name, { type: 'image/png' });

describe('captures d’écran du formulaire de publication', () => {
	it('accepte un écran de fin et des captures supplémentaires', () => {
		const form = new FormData();
		form.append('endScreen', pngFile());
		form.append('endScreenCaption', 'Composition finale');
		form.append('otherScreenshots', pngFile('stuff.png'));
		form.append('otherCaption', 'Stuff');
		form.append('removeScreenshot', '33333333-3333-4333-8333-333333333333');
		const result = readScreenshotForm(form);
		expect(result.error).toBe('');
		expect(result.uploads).toHaveLength(2);
		expect(result.uploads[0]).toMatchObject({ kind: 'fin_combat', caption: 'Composition finale' });
		expect(result.uploads[1]).toMatchObject({ kind: 'autre', caption: 'Stuff' });
		expect(result.removals).toEqual(['33333333-3333-4333-8333-333333333333']);
	});

	it('refuse les types non images, les fichiers vides et les légendes trop longues', () => {
		const badType = new FormData();
		badType.append('endScreen', new File(['hello'], 'note.txt', { type: 'text/plain' }));
		expect(readScreenshotForm(badType).error).toContain('PNG');
		const empty = new FormData();
		empty.append('endScreen', new File([], 'vide.png', { type: 'image/png' }));
		expect(readScreenshotForm(empty).uploads).toHaveLength(0);
		const longCaption = new FormData();
		longCaption.append('endScreen', pngFile());
		longCaption.append('endScreenCaption', 'x'.repeat(201));
		expect(readScreenshotForm(longCaption).error).toContain('200');
	});

	it('refuse plus de 6 captures ou plusieurs écrans de fin', () => {
		const tooMany = new FormData();
		for (let index = 0; index < 7; index += 1) tooMany.append('otherScreenshots', pngFile(`shot-${index}.png`));
		expect(readScreenshotForm(tooMany).error).toContain('6');
		const twoEnds = new FormData();
		twoEnds.append('endScreen', pngFile('a.png'));
		twoEnds.append('endScreen', pngFile('b.png'));
		expect(readScreenshotForm(twoEnds).error).toContain('Une seule');
	});
});
