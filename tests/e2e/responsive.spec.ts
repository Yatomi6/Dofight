import { expect, test } from '@playwright/test';
import { PUBLIC_AUTHOR_ID, PUBLIC_FIGHT_GRANGE_ID } from './mock-supabase';

const widths = [320, 360, 375, 390, 412, 768, 1024, 1440];
const keyPaths = ['/', '/combats', `/combats/${PUBLIC_FIGHT_GRANGE_ID}`, '/publier', '/statistiques', '/soutenir', '/guides', '/cgu'];
const publicPaths = [
	'/',
	'/combats',
	`/combats/${PUBLIC_FIGHT_GRANGE_ID}`,
	`/auteurs/${PUBLIC_AUTHOR_ID}`,
	'/statistiques',
	'/guides',
	'/donjons/grange-du-tournesol',
	'/classes/cra',
	'/succes/succes-koulosse',
	'/palmares?periode=all',
	'/a-propos',
	'/guides/analyser-un-combat',
	'/soutenir',
	'/cgu',
	'/confidentialite',
	'/mentions-legales',
	'/regles-records',
	'/retrait-contenu',
	'/publier',
	'/connexion',
	'/page-introuvable'
];

async function expectNoOverflow(page: import('@playwright/test').Page, label: string) {
	const widths = await page.evaluate(() => ({
		scroll: document.documentElement.scrollWidth,
		client: document.documentElement.clientWidth
	}));
	expect(widths.scroll, `${label} ne doit pas déborder horizontalement`).toBeLessThanOrEqual(widths.client + 1);
	await expect(page.locator('main#contenu')).toBeVisible();
}

test.describe('tailles d’écran et connexions dégradées', () => {
	for (const width of widths) {
		test(`pas de débordement sur les pages clés à ${width} px`, async ({ page }) => {
			await page.setViewportSize({ width, height: width <= 412 ? 780 : 900 });
			for (const path of keyPaths) {
				await page.goto(path);
				await expectNoOverflow(page, `${path} à ${width} px`);
			}
		});
	}

	for (const width of [320, 768, 1440]) {
		test(`pas de débordement sur toutes les pages publiques à ${width} px`, async ({ page }) => {
			await page.setViewportSize({ width, height: 900 });
			for (const path of publicPaths) {
				await page.goto(path);
				await expectNoOverflow(page, `${path} à ${width} px`);
			}
		});
	}

	test('rotation en paysage et zoom 200 % restent lisibles', async ({ page }) => {
		await page.setViewportSize({ width: 844, height: 390 });
		for (const path of ['/combats', `/combats/${PUBLIC_FIGHT_GRANGE_ID}`, '/publier']) {
			await page.goto(path);
			await expectNoOverflow(page, `${path} en paysage`);
		}
		// Zoom 200 % sur un écran 1280 px : largeur logique équivalente 640 px.
		await page.setViewportSize({ width: 640, height: 450 });
		for (const path of publicPaths) {
			await page.goto(path);
			await expectNoOverflow(page, `${path} à 200 %`);
		}
	});

	test('la recherche filtre localement, signale l’attente et conserve les filtres après rechargement', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto('/combats');
		await expect(page.locator('.result-count')).toContainText('4 combats');
		const search = page.getByRole('combobox', { name: 'Recherche' });
		await search.fill('Koulosse');
		await expect(page.locator('.result-count')).toContainText('1 combat');
		await expect(page.getByRole('link', { name: /Caverne du Koulosse/ })).toBeVisible();
		await page.getByRole('button', { name: 'Réinitialiser' }).click();
		await expect(page.locator('.result-count')).toContainText('4 combats');
		let release: (() => void) | undefined;
		const held = new Promise<void>((resolve) => {
			release = resolve;
		});
		await page.route('**/combats**', async (route) => {
			if (route.request().url().includes('member=Pandawa')) await held;
			await route.continue();
		});
		await page.getByRole('button', { name: 'Pandawa', exact: true }).click();
		await expect(page.locator('.fight-list')).toHaveAttribute('aria-busy', 'true');
		release?.();
		await expect(page).toHaveURL(/member=Pandawa/);
		await expect(page.locator('.result-count')).toContainText('1 combat');
		await page.goto('/combats?member=Cr%C3%A2');
		await page.reload();
		await expect(page).toHaveURL(/member=Cr%C3%A2/);
		await expect(page.locator('.result-count')).toContainText('3 combats');
		await expect(page.getByRole('button', { name: 'Crâ', exact: true })).toHaveAttribute('aria-pressed', 'true');
	});
});
