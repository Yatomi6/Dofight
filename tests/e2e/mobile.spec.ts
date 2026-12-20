import { expect, test } from '@playwright/test';
import { PUBLIC_AUTHOR_ID, PUBLIC_FIGHT_GRANGE_ID } from './mock-supabase';

const mobilePaths = ['/', '/combats', '/combats/' + PUBLIC_FIGHT_GRANGE_ID, '/auteurs/' + PUBLIC_AUTHOR_ID, '/statistiques', '/guides', '/donjons/grange-du-tournesol', '/classes/cra', '/succes/succes-koulosse', '/palmares?periode=all', '/soutenir', '/page-introuvable'];

test.describe('affichage mobile tactile', () => {
	for (const path of mobilePaths) {
		test(`pas de débordement horizontal sur ${path}`, async ({ page }) => {
			await page.goto(path);
			const widths = await page.evaluate(() => ({
				scroll: document.documentElement.scrollWidth,
				client: document.documentElement.clientWidth
			}));
			expect(widths.scroll).toBeLessThanOrEqual(widths.client + 1);
			await expect(page.locator('main#contenu')).toBeVisible();
		});
	}

	test('les filtres répondent au toucher', async ({ page }) => {
		await page.goto('/combats');
		const classes = await page.locator('.library-filter-panel .filter-chips').evaluate((element) => ({
			wrap: getComputedStyle(element).flexWrap, scrollWidth: element.scrollWidth, clientWidth: element.clientWidth
		}));
		expect(classes.wrap).toBe('wrap');
		expect(classes.scrollWidth).toBeLessThanOrEqual(classes.clientWidth + 1);
		await expect(page.locator('.library-filter-panel .filter-classes .filter-chip')).toHaveCount(21);
		await page.getByRole('button', { name: 'Pandawa', exact: true }).tap();
		await expect(page).toHaveURL(/member=Pandawa/);
		await expect(page.locator('.result-count')).toContainText('1 combat');
		await page.getByRole('button', { name: 'Réinitialiser' }).tap();
		await expect(page.locator('.result-count')).toContainText('4 combats');
	});

	test('les boutons principaux ont une taille tactile suffisante', async ({ page }) => {
		await page.goto('/combats');
		const boxes = await page.evaluate(() => [...document.querySelectorAll('.filter-panel .filter-chip, .header-action, .filter-achievement-list .achievement-check')]
			.map((element) => {
				const rect = element.getBoundingClientRect();
				return { width: rect.width, height: rect.height };
			}));
		for (const box of boxes) {
			expect(box.height).toBeGreaterThanOrEqual(36);
			expect(box.width).toBeGreaterThanOrEqual(36);
		}
		await page.goto('/combats/' + PUBLIC_FIGHT_GRANGE_ID);
		const timestampBoxes = await page.locator('.timestamp-button').evaluateAll((elements) => elements.map((element) => {
			const rect = element.getBoundingClientRect();
			return { width: rect.width, height: rect.height };
		}));
		expect(timestampBoxes.length).toBeGreaterThan(0);
		for (const box of timestampBoxes) expect(box.height).toBeGreaterThanOrEqual(36);
	});
});
