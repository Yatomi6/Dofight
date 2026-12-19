import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const pagesToAudit = [
	'/',
	'/combats',
	'/combats/gardien-des-brumes',
	'/auteurs/00000000-0000-4000-8000-000000000001',
	'/statistiques',
	'/publier',
	'/connexion',
	'/mot-de-passe-oublie',
	'/cgu',
	'/confidentialite',
	'/mentions-legales',
	'/page-introuvable'
];

test.describe('audit d’accessibilité automatisé', () => {
	for (const path of pagesToAudit) {
		test(`aucune violation WCAG A/AA sur ${path}`, async ({ page }) => {
			await page.goto(path);
			const results = await new AxeBuilder({ page })
				.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
				.analyze();
			const summary = results.violations
				.map((violation) => `${violation.id}: ${violation.help} — ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`)
				.join('\n');
			expect(results.violations, summary).toEqual([]);
		});
	}

	test('le lien d’évitement mène au contenu au clavier', async ({ page }) => {
		await page.goto('/');
		await page.keyboard.press('Tab');
		const skipLink = page.getByRole('link', { name: 'Aller au contenu principal' });
		await expect(skipLink).toBeFocused();
		await expect(skipLink).toBeVisible();
		await page.keyboard.press('Enter');
		await expect(page.locator('#contenu')).toBeFocused();
	});

	test('chaque page a un seul titre principal, des images avec attribut alt et une navigation marquée', async ({ page }) => {
		for (const path of ['/', '/combats', '/combats/gardien-des-brumes', '/auteurs/00000000-0000-4000-8000-000000000001', '/statistiques', '/page-introuvable']) {
			await page.goto(path);
			await expect(page.locator('h1')).toHaveCount(1);
			await expect(page.locator('img:not([alt])')).toHaveCount(0);
			await expect(page.locator('main#contenu')).toHaveCount(1);
			await expect(page.getByRole('navigation', { name: 'Navigation principale' })).toBeVisible();
		}
		await page.goto('/combats');
		await expect(page.getByRole('link', { name: 'Combats', exact: true })).toHaveAttribute('aria-current', 'page');
		await expect(page.getByRole('link', { name: 'Statistiques', exact: true })).not.toHaveAttribute('aria-current', 'page');
	});
});
