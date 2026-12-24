import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

export async function expectAccessible(page: Page, label: string) {
	const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
	const summary = results.violations.map((violation) => `${violation.id}: ${violation.help} — ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`).join('\n');
	expect(results.violations, `${label}\n${summary}`).toEqual([]);
	await expect(page.locator('h1'), `${label} doit avoir un seul titre principal`).toHaveCount(1);
	await expect(page.locator('img:not([alt])'), `${label} ne doit pas contenir d’image sans alt`).toHaveCount(0);
	await expect(page.locator('main#contenu'), `${label} doit contenir le contenu principal`).toHaveCount(1);
}

export async function continueWithDiscord(page: Page) {
	await page.getByRole('checkbox').check();
	await page.getByRole('button', { name: 'Continuer avec Discord' }).click();
}

export async function continueWithGoogle(page: Page) {
	await page.getByRole('checkbox').check();
	await page.getByRole('button', { name: 'Continuer avec Google' }).click();
}
