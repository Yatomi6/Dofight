import { expect, test } from '@playwright/test';

const demoAuthorId = '00000000-0000-4000-8000-000000000001';

test.describe('parcours critiques de la bibliothèque', () => {
	test('filtrer par classes, rechercher au clavier et trier les combats', async ({ page }) => {
		await page.goto('/combats');
		await expect(page.locator('main .page-heading')).toHaveCount(0);
		await expect(page.locator('.filter-panel')).toBeVisible();
		await expect(page.locator('.result-count')).toContainText('2 combats');

		await page.getByRole('button', { name: 'Pandawa', exact: true }).click();
		await expect(page).toHaveURL(/member=Pandawa/);
		await expect(page.locator('.result-count')).toContainText('1 combat');
		await expect(page.getByRole('link', { name: /Gardien des brumes/ })).toBeVisible();
		await expect(page.getByRole('link', { name: /Caverne de givre/ })).toHaveCount(0);

		await page.getByRole('button', { name: 'Féca', exact: true }).click();
		await expect(page).toHaveURL(/member=F%C3%A9ca/);
		await expect(page.getByText('Aucun combat trouvé')).toBeVisible();

		await page.getByRole('button', { name: 'Réinitialiser' }).click();
		await expect(page).toHaveURL(/\/combats$/);
		await expect(page.locator('.result-count')).toContainText('2 combats');

		const search = page.getByRole('combobox', { name: 'Recherche' });
		await search.focus();
		await search.fill('');
		await search.pressSequentially('Caverne');
		const option = page.getByRole('option', { name: /Caverne de givre/ });
		await expect(option).toBeVisible();
		await page.keyboard.press('ArrowDown');
		await page.keyboard.press('Enter');
		await expect(page).toHaveURL(/donjon=caverne-de-givre/);
		await expect(page.locator('.selected-dungeon')).toContainText('Caverne de givre');
		await expect(page.locator('.result-count')).toContainText('1 combat');

		await page.getByLabel('Succès').selectOption({ label: 'Briseur de glace' });
		await expect(page).toHaveURL(/achievement=Briseur\+de\+glace/);
		await expect(page.locator('.result-count')).toContainText('1 combat');
		await expect(page.getByRole('link', { name: /Caverne de givre/ })).toBeVisible();

		await page.getByRole('button', { name: 'Réinitialiser' }).click();
		await page.getByLabel('Trier par').selectOption('groupe-desc');
		await expect(page).toHaveURL(/tri=groupe-desc/);
		const titles = await page.locator('.fight-row .fight-name strong').allTextContents();
		expect(titles).toEqual(['Gardien des brumes', 'Caverne de givre']);
	});

	test('cliquer sur les liens boss, succès et auteur depuis une fiche combat', async ({ page }) => {
		await page.goto('/combats/caverne-de-givre');
		await expect(page.getByRole('heading', { level: 1, name: 'Caverne de givre' })).toBeVisible();
		await expect(page.locator('dt:has-text("Publication") + dd')).toHaveText('15/01/2025 11:00:00');

		const bossLink = page.getByRole('link', { name: 'Givre-Mort', exact: true });
		await expect(bossLink).toHaveAttribute('href', '/combats?q=Givre-Mort');
		await bossLink.click();
		await expect(page).toHaveURL(/\/combats\?q=Givre-Mort$/);
		await expect(page.locator('.result-count')).toContainText('1 combat');
		await expect(page.getByRole('link', { name: /Caverne de givre/ })).toBeVisible();

		await page.goto('/combats/caverne-de-givre');
		const achievementLink = page.getByRole('link', { name: 'Briseur de glace', exact: true });
		await expect(achievementLink).toHaveAttribute('href', '/combats?donjon=caverne-de-givre&achievement=Briseur%20de%20glace');
		await achievementLink.click();
		await expect(page).toHaveURL(/donjon=caverne-de-givre&achievement=Briseur/);
		await expect(page.locator('.selected-dungeon')).toContainText('Caverne de givre');
		await expect(page.locator('.result-count')).toContainText('1 combat');

		await page.goto('/combats/caverne-de-givre');
		const authorLink = page.getByRole('link', { name: 'Équipe Dofight', exact: true });
		await expect(authorLink).toHaveAttribute('href', '/auteurs/' + demoAuthorId);
		await authorLink.click();
		await expect(page).toHaveURL(new RegExp('/auteurs/' + demoAuthorId + '$'));
		await expect(page.getByRole('heading', { level: 1, name: 'Équipe Dofight' })).toBeVisible();
		await expect(page.getByText('2 combats publiés sur 2 donjons')).toBeVisible();
		await expect(page.getByRole('heading', { level: 2, name: 'Publications' })).toBeVisible();
		await expect(page.getByRole('link', { name: /Gardien des brumes/ })).toBeVisible();
		await expect(page.getByRole('link', { name: /Caverne de givre/ })).toBeVisible();
		await expect(page.getByText('Toi aussi, partage tes combats')).toHaveCount(0);
	});

	test('l’accueil mène aux combats et les pages publiques principales répondent', async ({ page }) => {
		await page.goto('/');
		await page.getByRole('link', { name: /Tous les combats/ }).first().click();
		await expect(page).toHaveURL(/\/combats$/);
		await page.goto('/statistiques');
		await expect(page.locator('main .page-heading')).toHaveCount(0);
		await expect(page.getByRole('heading', { level: 2, name: 'Donjons les plus publiés' })).toBeVisible();
		await expect(page.getByRole('heading', { level: 2, name: 'Durée moyenne par succès' }).locator('img')).toHaveCount(1);
		await expect(page.getByRole('heading', { level: 2, name: 'Durée moyenne par taille de groupe' }).locator('img')).toHaveCount(1);
		await page.goto('/publier');
		await expect(page.locator('main .page-heading')).toHaveCount(0);
		await expect(page.getByText('Connecte-toi pour publier ton combat.')).toBeVisible();
	});
});
