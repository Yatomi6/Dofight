import { expect, test, type Page } from '@playwright/test';
import { DEFAULT_SITE_URL } from '../../src/lib/seo.js';
import { PUBLIC_AUTHOR_ID, PUBLIC_FIGHT_GRANGE_ID, PUBLIC_FIGHT_KOULOSSE_ID } from './mock-supabase';

const siteUrl = DEFAULT_SITE_URL;

async function meta(page: Page, attribute: 'name' | 'property', key: string) {
	return page.locator(`meta[${attribute}="${key}"]`).getAttribute('content');
}

test.describe('SEO et partage', () => {
	test('la page d’accueil expose les balises Open Graph, Twitter et l’image de partage', async ({ page }) => {
		const response = await page.goto('/');
		expect(response?.status()).toBe(200);
		await expect(page).toHaveTitle('Dofight — Bibliothèque de combats');
		const description = await meta(page, 'name', 'description');
		expect(description).toContain('Explore les combats');
		expect(await meta(page, 'name', 'robots')).toBe('index, follow');
		expect(await meta(page, 'property', 'og:site_name')).toBe('Dofight');
		expect(await meta(page, 'property', 'og:locale')).toBe('fr_FR');
		expect(await meta(page, 'property', 'og:type')).toBe('website');
		expect(await meta(page, 'property', 'og:title')).toBe('Dofight — Bibliothèque de combats');
		expect(await meta(page, 'property', 'og:description')).toBe(description);
		expect(await meta(page, 'property', 'og:url')).toBe(siteUrl + '/');
		expect(await meta(page, 'property', 'og:image')).toBe(siteUrl + '/og-image.png');
		expect(await meta(page, 'property', 'og:image:width')).toBe('1200');
		expect(await meta(page, 'property', 'og:image:height')).toBe('630');
		expect(await meta(page, 'property', 'og:image:alt')).toContain('Dofight');
		expect(await meta(page, 'name', 'twitter:card')).toBe('summary_large_image');
		expect(await meta(page, 'name', 'twitter:image')).toBe(siteUrl + '/og-image.png');
		await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', siteUrl + '/');

		const image = await page.request.get('/og-image.png');
		expect(image.status()).toBe(200);
		expect(image.headers()['content-type']).toContain('image/png');
		expect((await image.body()).byteLength).toBeGreaterThan(10_000);
	});

	test('une fiche combat a ses propres titre, description et URL partagée', async ({ page }) => {
		await page.goto('/combats/' + PUBLIC_FIGHT_GRANGE_ID);
		expect(await meta(page, 'property', 'og:type')).toBe('article');
		expect(await meta(page, 'property', 'og:title')).toBe('Grange du Tournesol Affamé — Dofight');
		expect(await meta(page, 'property', 'og:url')).toBe(siteUrl + '/combats/' + PUBLIC_FIGHT_GRANGE_ID);
		expect(await meta(page, 'name', 'description')).toContain('Grange du Tournesol Affamé');
		await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', siteUrl + '/combats/' + PUBLIC_FIGHT_GRANGE_ID);
	});

	test('une page privée est exclue de l’indexation', async ({ page }) => {
		await page.goto('/connexion');
		expect(await meta(page, 'name', 'robots')).toBe('noindex, nofollow');
		await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
		expect(await meta(page, 'property', 'og:title')).toBe('Connexion — Dofight');
	});

	test('robots.txt oriente les moteurs et indique le plan du site', async ({ request }) => {
		const response = await request.get('/robots.txt');
		expect(response.status()).toBe(200);
		expect(response.headers()['content-type']).toContain('text/plain');
		const text = await response.text();
		expect(text).toContain('User-agent: *');
		for (const path of ['/compte', '/administration', '/connexion', '/publier', '/api/']) {
			expect(text).toContain('Disallow: ' + path);
		}
		expect(text).toContain('Sitemap: ' + siteUrl + '/sitemap.xml');
	});

	test('ads.txt déclare l’éditeur Google AdSense actif', async ({ request }) => {
		const response = await request.get('/ads.txt');
		expect(response.status()).toBe(200);
		expect(response.headers()['content-type']).toContain('text/plain');
		const text = await response.text();
		expect(text).toContain('google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0');
	});

	test('sitemap.xml liste les pages publiques, les combats et les auteurs', async ({ request }) => {
		const response = await request.get('/sitemap.xml');
		expect(response.status()).toBe(200);
		expect(response.headers()['content-type']).toContain('application/xml');
		const xml = await response.text();
		expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
		expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
		for (const path of [
			'/',
			'/combats',
			'/statistiques',
			'/guides',
			'/donjons',
			'/classes',
			'/succes',
			'/palmares',
			'/a-propos',
			'/guides/analyser-un-combat',
			'/soutenir',
			'/mentions-legales',
			'/confidentialite',
			'/cgu',
			'/regles-records',
			'/retrait-contenu',
			'/combats/' + PUBLIC_FIGHT_GRANGE_ID,
			'/combats/' + PUBLIC_FIGHT_KOULOSSE_ID,
			'/auteurs/' + PUBLIC_AUTHOR_ID,
			'/donjons/grange-du-tournesol',
			'/classes/cra',
			'/succes/succes-koulosse'
		]) {
			expect(xml).toContain(`<loc>${siteUrl}${path}</loc>`);
		}
		expect(xml).not.toContain('/compte</loc>');
		expect(xml).not.toContain('/administration</loc>');
	});

	test('la page 404 est personnalisée et propose des liens de retour', async ({ page }) => {
		const response = await page.goto('/route-qui-nexiste-pas');
		expect(response?.status()).toBe(404);
		await expect(page).toHaveTitle('Page introuvable — Dofight');
		await expect(page.getByRole('heading', { level: 1, name: 'Page introuvable' })).toBeVisible();
		expect(await meta(page, 'name', 'robots')).toBe('noindex, nofollow');
		await expect(page.getByRole('link', { name: 'Retour à l’accueil' })).toHaveAttribute('href', '/');
		await expect(page.getByRole('link', { name: 'Voir les combats' })).toHaveAttribute('href', '/combats');
		await expect(page.getByRole('link', { name: 'Consulter les statistiques' })).toHaveAttribute('href', '/statistiques');
	});

	test('une fiche introuvable utilise la même page 404', async ({ page }) => {
		const response = await page.goto('/combats/combat-inconnu');
		expect(response?.status()).toBe(404);
		await expect(page.getByRole('heading', { level: 1, name: 'Page introuvable' })).toBeVisible();
		await expect(page.getByRole('link', { name: 'Voir les combats' })).toBeVisible();
	});
});

test('le projet et le guide sont accessibles depuis le pied de page sans publicité', async ({ page }) => {
	await page.goto('/');
	await page.getByRole('link', { name: 'À propos', exact: true }).click();
	await expect(page.locator('h1')).toHaveText('À propos de Dofight');
	await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', siteUrl + '/a-propos');
	await page.getByRole('link', { name: 'Lire le guide pour analyser un combat' }).click();
	await expect(page.locator('h1')).toHaveText('Comment analyser un combat de donjon');
	await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', siteUrl + '/guides/analyser-un-combat');
	await expect(page.locator('script[data-dofight-adsense]')).toHaveCount(0);
	await page.getByRole('link', { name: 'Tous les guides' }).click();
	await expect(page.getByRole('link', { name: 'Comment analyser un combat de donjon' })).toBeVisible();
	for (const path of ['/mentions-legales', '/confidentialite']) {
		await page.goto(path);
		await expect(page.locator('a[href^="mailto:"]')).toHaveCount(1);
		await expect(page.locator('main')).not.toContainText('À compléter');
	}
});
