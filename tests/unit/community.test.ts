import { describe, expect, it } from 'vitest';
import { groupApprovedTimestamps, lastTimestampTitle, type FightTimestamp } from '../../src/lib/community.js';
import { readScreenshotForm } from '../../src/lib/server/publication.js';
import { SCREENSHOT_MAX_TOTAL_BYTES, SCREENSHOT_MIN_TARGET_BYTES, SCREENSHOT_TARGET_BYTES, screenshotTargetBytes } from '../../src/lib/imageCompression.js';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
const pngFile = (name = 'fin.png') => new File([PNG], name, { type: 'image/png' });

function marker(overrides: Partial<FightTimestamp> & Pick<FightTimestamp, 'id' | 'title' | 'label' | 'seconds'>): FightTimestamp {
	return {
		fight_id: 'combat-test',
		author_id: 'author-1',
		author_name: 'Yatomi',
		status: 'approved',
		created_at: '2026-01-01T10:00:00.000Z',
		...overrides
	};
}

describe('timecodes structurés par titre', () => {
	it('regroupe les timecodes validés par titre dans leur ordre d’arrivée et ignore les propositions en attente', () => {
		const groups = groupApprovedTimestamps([
			marker({ id: '1', title: 'Tours de jeu', label: 'Tour 1', seconds: 30 }),
			marker({ id: '2', title: 'Phase du boss', label: 'Phase 1', seconds: 60 }),
			marker({ id: '3', title: 'Tours de jeu', label: 'Tour 2', seconds: 90 }),
			marker({ id: '4', title: 'Tours de jeu', label: 'Tour 3', seconds: 120, status: 'pending' }),
			marker({ id: '5', title: 'Phase du boss', label: 'Phase 2', seconds: 150 })
		]);
		expect(groups.map((group) => group.title)).toEqual(['Tours de jeu', 'Phase du boss']);
		expect(groups[0].items.map((item) => item.label)).toEqual(['Tour 1', 'Tour 2']);
		expect(groups[1].items.map((item) => item.label)).toEqual(['Phase 1', 'Phase 2']);
	});

	it('préremplit le titre du dernier timecode de l’utilisateur, sinon du dernier visible', () => {
		const timestamps = [
			marker({
				id: '1',
				author_id: 'other',
				title: 'Phase du boss',
				label: 'Phase 1',
				seconds: 10,
				created_at: '2026-01-02T10:00:00.000Z'
			}),
			marker({
				id: '2',
				author_id: 'me',
				title: 'Tours de jeu',
				label: 'Tour 1',
				seconds: 20,
				created_at: '2026-01-03T10:00:00.000Z'
			}),
			marker({
				id: '3',
				author_id: 'other',
				title: 'Placement',
				label: 'Place',
				seconds: 30,
				created_at: '2026-01-04T10:00:00.000Z'
			})
		];
		expect(lastTimestampTitle(timestamps, 'me')).toBe('Tours de jeu');
		expect(lastTimestampTitle(timestamps, 'new')).toBe('Placement');
		expect(lastTimestampTitle([], 'me')).toBe('');
	});
});

describe('captures d’écran du formulaire de publication', () => {
	it('accepte un seul champ ordonné avec un écran de fin, une capture supplémentaire et une capture existante', () => {
		const form = new FormData();
		form.append('screenshots', pngFile('stuff.png'));
		form.append('screenshots', pngFile('fin.png'));
		form.append(
			'screenshotManifest',
			JSON.stringify([
				{ type: 'existing', id: '33333333-3333-4333-8333-333333333333', kind: 'autre', caption: 'Ancienne capture' },
				{ type: 'new', fileIndex: 0, kind: 'autre', caption: 'Stuff' },
				{ type: 'new', fileIndex: 1, kind: 'fin_combat', caption: 'Composition finale' }
			])
		);
		const result = readScreenshotForm(form, ['33333333-3333-4333-8333-333333333333']);
		expect(result.error).toBe('');
		expect(result.updates).toEqual([{ id: '33333333-3333-4333-8333-333333333333', kind: 'autre', caption: 'Ancienne capture', position: 0 }]);
		expect(result.uploads).toHaveLength(2);
		expect(result.uploads[0]).toMatchObject({ kind: 'autre', caption: 'Stuff', position: 1 });
		expect(result.uploads[1]).toMatchObject({ kind: 'fin_combat', caption: 'Composition finale', position: 2 });
	});

	it('refuse les types non images, les fichiers vides et les légendes trop longues', () => {
		const badType = new FormData();
		badType.append('screenshots', new File(['hello'], 'note.txt', { type: 'text/plain' }));
		badType.append('screenshotManifest', JSON.stringify([{ type: 'new', fileIndex: 0, kind: 'autre', caption: '' }]));
		expect(readScreenshotForm(badType).error).toContain('PNG');
		const empty = new FormData();
		empty.append('screenshots', new File([], 'vide.png', { type: 'image/png' }));
		empty.append('screenshotManifest', JSON.stringify([{ type: 'new', fileIndex: 0, kind: 'autre', caption: '' }]));
		const emptyResult = readScreenshotForm(empty);
		expect(emptyResult.error).not.toBe('');
		expect(emptyResult.uploads).toHaveLength(0);
		const longCaption = new FormData();
		longCaption.append('screenshots', pngFile());
		longCaption.append('screenshotManifest', JSON.stringify([{ type: 'new', fileIndex: 0, kind: 'autre', caption: 'x'.repeat(201) }]));
		expect(readScreenshotForm(longCaption).error).toContain('200');
	});

	it('refuse plus de 6 captures, plusieurs écrans de fin ou une capture existante inconnue', () => {
		const tooMany = new FormData();
		const manifest = [];
		for (let index = 0; index < 7; index += 1) {
			tooMany.append('screenshots', pngFile(`shot-${index}.png`));
			manifest.push({ type: 'new', fileIndex: index, kind: 'autre', caption: '' });
		}
		tooMany.append('screenshotManifest', JSON.stringify(manifest));
		expect(readScreenshotForm(tooMany).error).toContain('6');
		const twoEnds = new FormData();
		twoEnds.append('screenshots', pngFile('a.png'));
		twoEnds.append('screenshots', pngFile('b.png'));
		twoEnds.append(
			'screenshotManifest',
			JSON.stringify([
				{ type: 'new', fileIndex: 0, kind: 'fin_combat', caption: '' },
				{ type: 'new', fileIndex: 1, kind: 'fin_combat', caption: '' }
			])
		);
		expect(readScreenshotForm(twoEnds).error).toContain('Une seule');
		const unknownExisting = new FormData();
		unknownExisting.append('screenshotManifest', JSON.stringify([{ type: 'existing', id: '33333333-3333-4333-8333-333333333333', kind: 'autre', caption: '' }]));
		expect(readScreenshotForm(unknownExisting).error).toContain('introuvable');
	});

	it('accepte un formulaire sans captures et répartit le budget de compression', () => {
		const withoutScreenshots = readScreenshotForm(new FormData());
		expect(withoutScreenshots).toMatchObject({ error: '', manifestProvided: false, uploads: [], updates: [] });
		const withLegacyField = new FormData();
		withLegacyField.append('endScreen', pngFile());
		expect(readScreenshotForm(withLegacyField).error).toContain('invalide');
		expect(screenshotTargetBytes(1)).toBe(SCREENSHOT_TARGET_BYTES);
		expect(screenshotTargetBytes(6)).toBeLessThanOrEqual(Math.floor(SCREENSHOT_MAX_TOTAL_BYTES / 6));
		expect(screenshotTargetBytes(2, 1_500_000)).toBe(1_000_000);
		expect(screenshotTargetBytes(4, 10_000_000)).toBe(SCREENSHOT_MIN_TARGET_BYTES);
	});
});
