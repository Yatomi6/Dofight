import { expect, test } from '@playwright/test';
import { PUBLIC_AUTHOR_ID, PUBLIC_FIGHT_KOULOSSE_ID } from './mock-supabase';

test.describe('parcours critiques de la bibliothèque', () => {
	test('filtrer par classes, rechercher au clavier et trier les combats', async ({ page }) => {
		await page.goto('/combats');
		await expect(page.locator('main .page-heading')).toHaveCount(0);
		await expect(page.locator('body')).not.toContainText(/démo/i);
		await expect(page.locator('.filter-panel')).toBeVisible();
		await expect(page.locator('.result-count')).toContainText('2 combats');

		await page.getByRole('button', { name: 'Pandawa', exact: true }).click();
		await expect(page).toHaveURL(/member=Pandawa/);
		await expect(page.locator('.result-count')).toContainText('1 combat');
		await expect(page.getByRole('link', { name: /Grange du Tournesol Affamé/ })).toBeVisible();
		await expect(page.getByRole('link', { name: /Caverne du Koulosse/ })).toHaveCount(0);

		await page.getByRole('button', { name: 'Féca', exact: true }).click();
		await expect(page).toHaveURL(/member=F%C3%A9ca/);
		await expect(page.getByText('Aucun combat trouvé')).toBeVisible();

		await page.getByRole('button', { name: 'Réinitialiser' }).click();
		await expect(page).toHaveURL(/\/combats$/);
		await expect(page.locator('.result-count')).toContainText('2 combats');

		const search = page.getByRole('combobox', { name: 'Recherche' });
		await search.focus();
		await search.fill('');
		await search.pressSequentially('Koulosse');
		const option = page.getByRole('option', { name: /Caverne du Koulosse/ });
		await expect(option).toBeVisible();
		await page.keyboard.press('ArrowDown');
		await page.keyboard.press('Enter');
		await expect(page).toHaveURL(/donjon=caverne-du-koulosse/);
		await expect(page.locator('.selected-dungeon')).toContainText('Caverne du Koulosse');
		await expect(page.locator('.result-count')).toContainText('1 combat');

		await page.getByLabel('Succès').selectOption({ label: 'Vaincre le Koulosse' });
		await expect(page).toHaveURL(/achievement=Vaincre\+le\+Koulosse/);
		await expect(page.locator('.result-count')).toContainText('1 combat');
		await expect(page.getByRole('link', { name: /Caverne du Koulosse/ })).toBeVisible();

		await page.getByRole('button', { name: 'Réinitialiser' }).click();
		await page.getByLabel('Trier par').selectOption('groupe-desc');
		await expect(page).toHaveURL(/tri=groupe-desc/);
		const titles = await page.locator('.fight-row .fight-name strong').allTextContents();
		expect(titles).toEqual(['Grange du Tournesol Affamé', 'Caverne du Koulosse']);
	});

	test('cliquer sur les liens boss, succès et auteur depuis une fiche combat', async ({ page }) => {
		await page.goto('/combats/' + PUBLIC_FIGHT_KOULOSSE_ID);
		await expect(page.getByRole('heading', { level: 1, name: 'Caverne du Koulosse' })).toBeVisible();
		await expect(page.locator('body')).not.toContainText(/démo/i);
		await expect(page.locator('dt:has-text("Publication") + dd')).toHaveText('15/01/2025 11:00:00');

		const bossLink = page.getByRole('link', { name: 'Koulosse', exact: true });
		await expect(bossLink).toHaveAttribute('href', '/combats?q=Koulosse');
		await bossLink.click();
		await expect(page).toHaveURL(/\/combats\?q=Koulosse$/);
		await expect(page.locator('.result-count')).toContainText('1 combat');
		await expect(page.getByRole('link', { name: /Caverne du Koulosse/ })).toBeVisible();

		await page.goto('/combats/' + PUBLIC_FIGHT_KOULOSSE_ID);
		const achievementLink = page.getByRole('link', { name: 'Vaincre le Koulosse', exact: true });
		await expect(achievementLink).toHaveAttribute('href', '/combats?donjon=caverne-du-koulosse&achievement=Vaincre%20le%20Koulosse');
		await achievementLink.click();
		await expect(page).toHaveURL(/donjon=caverne-du-koulosse&achievement=Vaincre/);
		await expect(page.locator('.selected-dungeon')).toContainText('Caverne du Koulosse');
		await expect(page.locator('.result-count')).toContainText('1 combat');

		await page.goto('/combats/' + PUBLIC_FIGHT_KOULOSSE_ID);
		const authorLink = page.getByRole('link', { name: 'Yatomi', exact: true });
		await expect(authorLink).toHaveAttribute('href', '/auteurs/' + PUBLIC_AUTHOR_ID);
		await authorLink.click();
		await expect(page).toHaveURL(new RegExp('/auteurs/' + PUBLIC_AUTHOR_ID + '$'));
		await expect(page.getByRole('heading', { level: 1, name: 'Yatomi' })).toBeVisible();
		await expect(page.getByText('2 combats publiés sur 2 donjons')).toBeVisible();
		await expect(page.getByRole('heading', { level: 2, name: 'Publications' })).toBeVisible();
		await expect(page.getByRole('link', { name: /Grange du Tournesol Affamé/ })).toBeVisible();
		await expect(page.getByRole('link', { name: /Caverne du Koulosse/ })).toBeVisible();
		await expect(page.getByText('Toi aussi, partage tes combats')).toHaveCount(0);
	});

	test('l’accueil mène aux combats et les pages publiques principales répondent', async ({ page }) => {
		await page.goto('/');
		await expect(page.locator('body')).not.toContainText(/démo/i);
		await page.getByRole('link', { name: /Tous les combats/ }).first().click();
		await expect(page).toHaveURL(/\/combats$/);
		await page.goto('/statistiques');
		await expect(page.locator('main .page-heading')).toHaveCount(0);
		await expect(page.locator('body')).not.toContainText(/démo/i);
		await expect(page.getByText('Démos exclues')).toHaveCount(0);
		await expect(page.getByRole('heading', { level: 2, name: 'Donjons les plus publiés' })).toBeVisible();
		await expect(page.getByRole('heading', { level: 2, name: 'Durée moyenne par succès' }).locator('img')).toHaveCount(1);
		await expect(page.getByRole('heading', { level: 2, name: 'Durée moyenne par taille de groupe' }).locator('img')).toHaveCount(1);
		await page.goto('/publier');
		await expect(page.locator('main .page-heading')).toHaveCount(0);
		await expect(page.getByText('Connecte-toi pour publier ton combat.')).toBeVisible();
	});
});
