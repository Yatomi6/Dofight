import { expect, test, type Page } from '@playwright/test';
import { PUBLIC_AUTHOR_ID, PUBLIC_FIGHT_GRANGE_ID } from './mock-supabase';

async function waitForStablePage(page: Page) {
	await expect(page.locator('main#contenu')).toBeVisible();
	await page.evaluate(() => document.fonts.ready);
	await page.waitForFunction(() => [...document.images].every((image) => image.complete));
	await page.waitForFunction(() => {
		const images = [...document.images];
		return images.every((image) => image.naturalWidth > 0);
	});
}

const visuals = [
	{ name: 'accueil', path: '/' },
	{ name: 'combats', path: '/combats' },
	{ name: 'fiche-combat', path: '/combats/' + PUBLIC_FIGHT_GRANGE_ID },
	{ name: 'auteur', path: '/auteurs/' + PUBLIC_AUTHOR_ID },
	{ name: 'statistiques', path: '/statistiques' },
	{ name: 'a-propos', path: '/a-propos' },
	{ name: 'soutenir', path: '/soutenir' }
];

test.describe('tests visuels de référence', () => {
	test.use({ viewport: { width: 1280, height: 900 } });

	for (const visual of visuals) {
		test(`capture de la page ${visual.path}`, async ({ page }) => {
			await page.emulateMedia({ reducedMotion: 'reduce' });
			await page.goto(visual.path);
			await waitForStablePage(page);
			await expect(page).toHaveScreenshot(`${visual.name}.png`, {
				animations: 'disabled',
				caret: 'hide',
				fullPage: false,
				maxDiffPixelRatio: 0.02,
				threshold: 0.2
			});
		});
	}

	test('capture de l’accueil en thème sombre', async ({ page }) => {
		await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
		await page.goto('/');
		await waitForStablePage(page);
		await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
		await expect(page).toHaveScreenshot('accueil-sombre.png', {
			animations: 'disabled',
			caret: 'hide',
			fullPage: false,
			maxDiffPixelRatio: 0.02,
			threshold: 0.2
		});
	});
});
