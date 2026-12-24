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
	'/a-propos',
	'/guides/analyser-un-combat',
	'/soutenir',
	'/publier',
	'/connexion',
	'/cgu',
	'/confidentialite',
	'/mentions-legales',
	'/regles-records',
	'/retrait-contenu',
	'/page-introuvable'
];

test.describe('audit d’accessibilité automatisé', () => {
	for (const path of pagesToAudit) {
		test(`aucune violation WCAG A/AA sur ${path}`, async ({ page }) => {
			if (path === '/soutenir') {
				await page.route('https://googleads.g.doubleclick.net/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><html lang="fr"><body style="color:#000;background:#fff"><p>Emplacement publicitaire</p></body></html>' }));
			}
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

	test('le mode sombre se bascule, persiste et reste accessible', async ({ page }) => {
		await page.route('https://googleads.g.doubleclick.net/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><html lang="fr"><body style="color:#000;background:#fff"><p>Emplacement publicitaire</p></body></html>' }));
		await page.goto('/');
		await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
		const toggle = page.getByRole('button', { name: 'Changer de thème' });
		await expect(toggle).toBeVisible();
		await expect(page.locator('.theme-icon-moon')).toBeVisible();
		await expect(page.locator('.theme-icon-sun')).toBeHidden();
		await toggle.click();
		await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
		await expect(page.locator('.theme-icon-sun')).toBeVisible();
		await expect(page.locator('.theme-icon-moon')).toBeHidden();
		expect(await page.evaluate(() => localStorage.getItem('dofight-theme'))).toBe('dark');
		expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(12, 18, 16)');
		expect(await page.locator('#theme-color-meta').getAttribute('content')).toBe('#0c1210');
		await expectAccessible(page, '/ mode sombre');
		for (const path of ['/combats', '/statistiques', '/publier', '/connexion', '/guides', '/palmares?periode=all', '/soutenir']) {
			await page.goto(path);
			await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
			await expectAccessible(page, `${path} mode sombre`);
		}
		await toggle.click();
		await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
		await expect(page.locator('.theme-icon-moon')).toBeVisible();
		expect(await page.evaluate(() => localStorage.getItem('dofight-theme'))).toBe('light');
	});

	test('le thème suit la préférence système sombre et ses changements par défaut', async ({ page }) => {
		await page.emulateMedia({ colorScheme: 'dark' });
		await page.goto('/');
		await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
		await expect(page.locator('.theme-icon-sun')).toBeVisible();
		await page.emulateMedia({ colorScheme: 'light' });
		await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
		await expect(page.locator('.theme-icon-moon')).toBeVisible();
	});

	test('le focus clavier reste visible sur les contrôles', async ({ page }) => {
		await page.goto('/combats');
		const search = page.getByRole('combobox', { name: 'Recherche' });
		await search.focus();
		const outline = await search.evaluate((element) => {
			const style = getComputedStyle(element);
			return { style: style.outlineStyle, width: Number.parseFloat(style.outlineWidth) };
		});
		expect(outline.style).not.toBe('none');
		expect(outline.width).toBeGreaterThanOrEqual(2);
	});

	test('la réduction des animations est respectée', async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await page.goto('/guides');
		expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
		const slow = await page.evaluate(
			() =>
				[...document.querySelectorAll('*')].filter((element) => {
					const style = getComputedStyle(element);
					const longest = (value: string) => Math.max(...value.split(',').map((entry) => Number.parseFloat(entry) || 0));
					return longest(style.transitionDuration) > 0.05 || longest(style.animationDuration) > 0.05;
				}).length
		);
		expect(slow).toBe(0);
	});

	test('la navigation principale est nommée et marque la page courante', async ({ page }) => {
		await page.goto('/combats');
		await expect(page.getByRole('navigation', { name: 'Navigation principale' })).toBeVisible();
		const nav = page.getByRole('navigation', { name: 'Navigation principale' });
		const hrefs = await nav.getByRole('link').evaluateAll((links) => links.map((link) => link.getAttribute('href')));
		expect(hrefs).toEqual(['/combats', '/guides', '/publier', '/palmares', '/statistiques', '/soutenir']);
		const palmaresBox = await nav.getByRole('link', { name: 'Palmarès', exact: true }).boundingBox();
		const statsBox = await nav.getByRole('link', { name: 'Statistiques', exact: true }).boundingBox();
		const supportBox = await nav.getByRole('link', { name: 'Soutenir', exact: true }).boundingBox();
		expect(palmaresBox).not.toBeNull();
		expect(statsBox).not.toBeNull();
		expect(supportBox).not.toBeNull();
		expect(palmaresBox!.x + palmaresBox!.width).toBeLessThan(statsBox!.x);
		expect(statsBox!.x + statsBox!.width).toBeLessThan(supportBox!.x);
		await expect(page.getByRole('link', { name: 'Combats', exact: true })).toHaveAttribute('aria-current', 'page');
		await expect(page.getByRole('link', { name: 'Statistiques', exact: true })).not.toHaveAttribute('aria-current', 'page');
	});

	test('l’en-tête avec six onglets ne déborde pas à 1024 px', async ({ page }) => {
		await page.setViewportSize({ width: 1024, height: 800 });
		await page.goto('/combats');
		const widths = await page.evaluate(() => ({
			scroll: document.documentElement.scrollWidth,
			client: document.documentElement.clientWidth
		}));
		expect(widths.scroll).toBeLessThanOrEqual(widths.client + 1);
		const nav = page.getByRole('navigation', { name: 'Navigation principale' });
		for (const label of ['Combats', 'Guides', 'Publier', 'Palmarès', 'Statistiques', 'Soutenir']) {
			const link = nav.getByRole('link', { name: label, exact: true });
			await expect(link).toBeVisible();
			const box = await link.boundingBox();
			expect(box).not.toBeNull();
			expect(box!.x).toBeGreaterThanOrEqual(0);
			expect(box!.x + box!.width).toBeLessThanOrEqual(1024);
		}
	});
});

test('les six illustrations du menu sont distinctes et ne masquent aucun lien', async ({ page }) => {
	await page.goto('/a-propos');
	const nav = page.getByRole('navigation', { name: 'Navigation principale' });
	const icons = nav.locator('img.game-icon');
	await expect(icons).toHaveCount(6);
	const sources = await icons.evaluateAll((images) => images.map((img) => img.getAttribute('src')));
	expect(new Set(sources).size).toBe(6);
	await expect.poll(() => icons.evaluateAll((images) => images.every((img) => img instanceof HTMLImageElement && img.naturalWidth > 0 && img.alt === ''))).toBe(true);
	for (const width of [320, 375, 490, 768, 1024, 1181, 1280]) {
		await page.setViewportSize({ width, height: 800 });
		expect(await nav.evaluate((el) => el.scrollWidth <= el.clientWidth + 1 && el.getBoundingClientRect().right <= window.innerWidth), `Menu à ${width}px`).toBe(true);
	}
});
