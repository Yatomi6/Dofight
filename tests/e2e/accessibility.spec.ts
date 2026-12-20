import { expect, test } from '@playwright/test';
import { PUBLIC_AUTHOR_ID, PUBLIC_FIGHT_GRANGE_ID } from './mock-supabase';
import { expectAccessible } from './support';

const pagesToAudit = [
	'/',
	'/combats',
	'/combats/' + PUBLIC_FIGHT_GRANGE_ID,
	'/auteurs/' + PUBLIC_AUTHOR_ID,
	'/statistiques',
	'/statistiques?periode=24h',
	'/statistiques?periode=365d',
	'/guides',
	'/donjons',
	'/donjons/grange-du-tournesol',
	'/classes',
	'/classes/cra',
	'/succes',
	'/succes/succes-koulosse',
	'/palmares?periode=all',
	'/soutenir',
	'/publier',
	'/connexion',
	'/cgu',
	'/confidentialite',
	'/mentions-legales',
	'/page-introuvable'
];

test.describe('audit d’accessibilité automatisé', () => {
	for (const path of pagesToAudit) {
		test(`aucune violation WCAG A/AA sur ${path}`, async ({ page }) => {
			await page.goto(path);
			await expectAccessible(page, path);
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

	test('les onglets principaux n’affichent pas de bloc titre en haut de page', async ({ page }) => {
		for (const path of ['/combats', '/publier', '/statistiques', '/connexion', '/guides', '/palmares']) {
			await page.goto(path);
			await expect(page.locator('.page-heading')).toHaveCount(0);
		}
	});

	test('la navigation principale est nommée et marque la page courante', async ({ page }) => {
		await page.goto('/combats');
		await expect(page.getByRole('navigation', { name: 'Navigation principale' })).toBeVisible();
		const nav = page.getByRole('navigation', { name: 'Navigation principale' });
		const hrefs = await nav.getByRole('link').evaluateAll((links) => links.map((link) => link.getAttribute('href')));
		expect(hrefs).toEqual(['/combats', '/guides', '/publier', '/palmares', '/statistiques']);
		const palmaresBox = await nav.getByRole('link', { name: 'Palmarès', exact: true }).boundingBox();
		const statsBox = await nav.getByRole('link', { name: 'Statistiques', exact: true }).boundingBox();
		expect(palmaresBox).not.toBeNull();
		expect(statsBox).not.toBeNull();
		expect(palmaresBox!.x + palmaresBox!.width).toBeLessThan(statsBox!.x);
		await expect(page.getByRole('link', { name: 'Combats', exact: true })).toHaveAttribute('aria-current', 'page');
		await expect(page.getByRole('link', { name: 'Statistiques', exact: true })).not.toHaveAttribute('aria-current', 'page');
	});
});
