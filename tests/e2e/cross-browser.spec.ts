import { expect, test } from '@playwright/test';
import { PUBLIC_AUTHOR_ID, PUBLIC_FIGHT_GRANGE_ID } from './mock-supabase';
import { expectAccessible } from './support';

const publicPaths = ['/', '/combats', `/combats/${PUBLIC_FIGHT_GRANGE_ID}`, `/auteurs/${PUBLIC_AUTHOR_ID}`, '/statistiques', '/guides', '/donjons/grange-du-tournesol', '/palmares?periode=all', '/a-propos', '/soutenir', '/cgu', '/regles-records', '/retrait-contenu', '/publier', '/connexion', '/page-introuvable'];

test.describe('compatibilité navigateurs', () => {
	test('les pages publiques s’affichent sans débordement sur mobile et ordinateur', async ({ page }) => {
		for (const viewport of [
			{ width: 390, height: 844 },
			{ width: 1280, height: 800 }
		]) {
			await page.setViewportSize(viewport);
			for (const path of publicPaths) {
				await page.goto(path);
				const widths = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
				expect(widths.scroll, `${path} à ${viewport.width} px`).toBeLessThanOrEqual(widths.client + 1);
				await expect(page.locator('main#contenu')).toBeVisible();
				await expect(page.locator('h1')).toHaveCount(1);
			}
		}
	});

	test('les pages clés restent accessibles WCAG A/AA', async ({ page }) => {
		for (const path of ['/', '/combats', `/combats/${PUBLIC_FIGHT_GRANGE_ID}`, '/publier', '/regles-records', '/retrait-contenu']) {
			await page.goto(path);
			await expectAccessible(page, path);
		}
	});

	test('navigation clavier : lien d’évitement, recherche et fermeture de la liste par Échap', async ({ page }) => {
		await page.goto('/');
		await page.keyboard.press('Tab');
		const skipLink = page.getByRole('link', { name: 'Aller au contenu principal' });
		await expect(skipLink).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(page.locator('#contenu')).toBeFocused();

		await page.goto('/combats');
		const search = page.getByRole('combobox', { name: 'Recherche' });
		await search.focus();
		await search.pressSequentially('Koulosse');
		await expect(page.getByRole('option', { name: /Caverne du Koulosse/ })).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(page.getByRole('option', { name: /Caverne du Koulosse/ })).toHaveCount(0);
		await expect(search).toBeFocused();
		await expect(search).toHaveValue('Koulosse');
	});

	test('le menu des tris se ferme avec Échap et rend le focus au déclencheur', async ({ page }) => {
		await page.goto('/combats');
		const trigger = page.locator('.filter-sort-add summary');
		await trigger.focus();
		await page.keyboard.press('Enter');
		await expect(page.locator('.filter-sort-add')).toHaveAttribute('open', '');
		await page.keyboard.press('Escape');
		await expect(page.locator('.filter-sort-add')).not.toHaveAttribute('open', '');
		await expect(trigger).toBeFocused();
	});
});
