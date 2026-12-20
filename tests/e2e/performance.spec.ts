import { expect, test, type Page } from '@playwright/test';
import { PUBLIC_AUTHOR_ID, PUBLIC_FIGHT_GRANGE_ID } from './mock-supabase';

type WebVitals = { cls: number; lcp: number; resources: number; scripts: number };

declare global {
	interface Window {
		__dofightVitals?: { cls: number; lcp: number };
	}
}

async function collectVitals(page: Page, path: string): Promise<WebVitals> {
	await page.addInitScript(() => {
		window.__dofightVitals = { cls: 0, lcp: 0 };
		new PerformanceObserver((list) => {
			for (const entry of list.getEntries()) {
				const shift = entry as PerformanceEntry & { value?: number; hadRecentInput?: boolean };
				if (!shift.hadRecentInput && typeof shift.value === 'number') window.__dofightVitals!.cls += shift.value;
			}
		}).observe({ type: 'layout-shift', buffered: true });
		new PerformanceObserver((list) => {
			const entries = list.getEntries();
			const last = entries.at(-1);
			if (last) window.__dofightVitals!.lcp = last.startTime;
		}).observe({ type: 'largest-contentful-paint', buffered: true });
	});
	await page.goto(path, { waitUntil: 'load' });
	await page.evaluate(() => document.fonts.ready);
	await page.waitForTimeout(750);
	return page.evaluate(() => {
		const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
		const scripts = resources.filter((entry) => entry.initiatorType === 'script' || /\.js(\?|$)/.test(entry.name));
		return {
			cls: window.__dofightVitals?.cls ?? 0,
			lcp: window.__dofightVitals?.lcp ?? 0,
			resources: resources.length,
			scripts: scripts.reduce((total, entry) => total + (entry.transferSize || entry.encodedBodySize || 0), 0)
		};
	});
}

const paths = ['/', '/combats', '/combats/' + PUBLIC_FIGHT_GRANGE_ID, '/auteurs/' + PUBLIC_AUTHOR_ID, '/statistiques', '/soutenir'];

test.describe('performance et stabilité visuelle (CLS)', () => {
	test.use({ viewport: { width: 1280, height: 900 } });

	for (const path of paths) {
		test(`CLS faible et LCP maîtrisé sur ${path}`, async ({ page }) => {
			const vitals = await collectVitals(page, path);
			expect(vitals.cls, `CLS sur ${path}`).toBeLessThanOrEqual(0.1);
			expect(vitals.lcp, `LCP sur ${path}`).toBeGreaterThan(0);
			expect(vitals.lcp, `LCP sur ${path}`).toBeLessThanOrEqual(3000);
			expect(vitals.resources, `ressources sur ${path}`).toBeGreaterThan(0);
			expect(vitals.scripts, `poids JS sur ${path}`).toBeLessThan(1_500_000);
		});
	}

	test('CLS et LCP restent faibles sur mobile', async ({ browser }) => {
		const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
		try {
			for (const path of ['/', '/combats', '/combats/' + PUBLIC_FIGHT_GRANGE_ID]) {
				// Une page neuve par URL : un seul observateur PerformanceObserver par mesure.
				const page = await context.newPage();
				const vitals = await collectVitals(page, path);
				expect(vitals.cls, `CLS mobile sur ${path}`).toBeLessThanOrEqual(0.1);
				expect(vitals.lcp, `LCP mobile sur ${path}`).toBeLessThanOrEqual(3000);
				await page.close();
			}
		} finally {
			await context.close();
		}
	});
});
