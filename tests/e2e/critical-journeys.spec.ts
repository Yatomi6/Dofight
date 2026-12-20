import { expect, test } from '@playwright/test';
import { PUBLIC_AUTHOR_ID, PUBLIC_FIGHT_GRANGE_ID, PUBLIC_FIGHT_GRANGE_SOLO_CRA_ID, PUBLIC_FIGHT_GRANGE_SOLO_IOP_ID, PUBLIC_FIGHT_KOULOSSE_ID, PUBLIC_SOLO_AUTHOR_ID } from './mock-supabase';
import { continueWithDiscord } from './support';

test.describe('parcours critiques de la bibliothèque', () => {
	test('filtrer par classes, rechercher au clavier et trier les combats', async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto('/combats');
		await expect(page.locator('main .page-heading')).toHaveCount(0);
		await expect(page.locator('body')).not.toContainText(/démo/i);
		await expect(page.locator('.filter-panel')).toBeVisible();
		await expect(page.getByRole('heading', { name: /Mes filtres enregistrés/ })).toBeVisible();
		await expect(page.locator('.saved-filters')).toContainText('Connecte-toi');
		await expect(page.locator('main')).not.toContainText('Tous les critères actifs sont enregistrés');
		await expect(page.locator('.result-count')).toContainText('4 combats');
		await expect(page.locator('.fight-row .fight-version')).toHaveCount(4);
		await expect(page.locator('.fight-row .fight-version').first()).toHaveText('Version 3.8.4.9');
		const rowVersionSize = await page
			.locator('.fight-row .fight-version')
			.first()
			.evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize));
		expect(rowVersionSize).toBeLessThanOrEqual(12);
		const layout = await page.evaluate(() => {
			const panel = document.querySelector('.filter-panel')!;
			const savedNode = panel.querySelector('.saved-filters')!;
			const sortNode = panel.querySelector('.filter-sort-add')!;
			const saved = savedNode.getBoundingClientRect();
			const sort = sortNode.getBoundingClientRect();
			const panelBox = panel.getBoundingClientRect();
			const chips = panel.querySelector('.filter-chips')!;
			const chipBoxes = [...chips.querySelectorAll('.filter-chip')].map((element) => element.getBoundingClientRect());
			const controls = [...panel.children].map((element) => element.getBoundingClientRect());
			return {
				savedParentIsPanel: savedNode.parentElement === panel,
				savedAfterSortInDom: sortNode.nextElementSibling === savedNode,
				savedLeft: saved.left,
				savedRight: saved.right,
				savedTop: saved.top,
				sortRight: sort.right,
				sortBottom: sort.bottom,
				panelLeft: panelBox.left,
				panelRight: panelBox.right,
				controlsMaxRight: Math.max(...controls.map((box) => box.right)),
				panelScrollWidth: panel.scrollWidth,
				panelClientWidth: panel.clientWidth,
				chipsWrap: getComputedStyle(chips).flexWrap,
				chipsOverflowX: getComputedStyle(chips).overflowX,
				chipsScrollWidth: chips.scrollWidth,
				chipsClientWidth: chips.clientWidth,
				chipsCount: chipBoxes.length,
				chipsInsidePanel: chipBoxes.every((box) => box.left >= panelBox.left - 1 && box.right <= panelBox.right + 1)
			};
		});
		expect(layout.savedParentIsPanel).toBe(true);
		expect(layout.savedAfterSortInDom).toBe(true);
		expect(layout.savedLeft).toBeGreaterThanOrEqual(layout.sortRight - 1);
		expect(layout.savedTop).toBeLessThan(layout.sortBottom);
		expect(layout.savedLeft).toBeGreaterThanOrEqual(layout.panelLeft);
		expect(layout.savedRight).toBeLessThanOrEqual(layout.panelRight);
		expect(layout.controlsMaxRight).toBeLessThanOrEqual(layout.panelRight);
		expect(layout.panelScrollWidth).toBeLessThanOrEqual(layout.panelClientWidth + 1);
		expect(layout.chipsWrap).toBe('wrap');
		expect(layout.chipsOverflowX).toBe('visible');
		expect(layout.chipsScrollWidth).toBeLessThanOrEqual(layout.chipsClientWidth + 1);
		expect(layout.chipsCount).toBe(21);
		expect(layout.chipsInsidePanel).toBe(true);

		const versionSelect = page.locator('.filter-version select');
		await expect(versionSelect.locator('option')).toHaveText(['Toutes', '3.8.4.9', '3.8.3.6']);
		await versionSelect.selectOption('3.8.3.6');
		await expect(page).toHaveURL(/version=3\.8\.3\.6/);
		await expect(page.locator('.result-count')).toContainText('1 combat');
		await expect(page.getByRole('link', { name: /Caverne du Koulosse/ })).toBeVisible();
		await expect(page.getByRole('link', { name: /Grange du Tournesol Affamé/ })).toHaveCount(0);
		await page.getByRole('button', { name: 'Réinitialiser' }).click();
		await expect(page).toHaveURL(/\/combats$/);
		await expect(versionSelect).toHaveValue('');
		await page.goto('/combats?version=9.9.9');
		await expect(page).toHaveURL(/\/combats$/);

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
		await expect(page.locator('.result-count')).toContainText('4 combats');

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
		const selectedLayout = await page.locator('.filter-panel').evaluate((element) => ({
			scrollWidth: element.scrollWidth,
			clientWidth: element.clientWidth
		}));
		expect(selectedLayout.scrollWidth).toBeLessThanOrEqual(selectedLayout.clientWidth + 1);

		await expect(page.locator('.achievement-check img').first()).toBeVisible();
		const koulosseAch = page.getByRole('checkbox', { name: 'Vaincre le Koulosse' });
		const sansFauteAch = page.getByRole('checkbox', { name: 'Koulosse sans faute' });
		await koulosseAch.check();
		await expect(page).toHaveURL(/achievement=Vaincre\+le\+Koulosse/);
		await expect(page.locator('.result-count')).toContainText('1 combat');
		await sansFauteAch.check();
		await expect(page).toHaveURL(/achievement=Koulosse\+sans\+faute/);
		await expect(page).toHaveURL(/achievement=Vaincre\+le\+Koulosse/);
		await expect(page.locator('.result-count')).toContainText('1 combat');
		await sansFauteAch.uncheck();
		await expect(page).toHaveURL(/achievement=Vaincre\+le\+Koulosse/);
		await expect(page).not.toHaveURL(/Koulosse\+sans\+faute/);
		await expect(page.getByRole('link', { name: /Caverne du Koulosse/ })).toBeVisible();

		await page.getByRole('button', { name: 'Réinitialiser' }).click();
		await page.getByLabel('Trier par').selectOption('groupe-desc');
		await expect(page).toHaveURL(/tri=groupe-desc/);
		await page.locator('.filter-sort-add summary').click();
		await page.locator('.filter-sort-menu').getByRole('button', { name: 'Plus anciens', exact: true }).click();
		await expect(page).toHaveURL(/tri=groupe-desc&tri=ancien/);
		await expect(page.locator('.filter-sort-add summary')).toHaveText('+1');
		const sortPanelLayout = await page.locator('.filter-panel').evaluate((element) => ({
			scrollWidth: element.scrollWidth,
			clientWidth: element.clientWidth
		}));
		expect(sortPanelLayout.scrollWidth).toBeLessThanOrEqual(sortPanelLayout.clientWidth + 1);
		await page.locator('.filter-sort-add summary').click();
		await expect(page.locator('.filter-sort-extra select')).toHaveValue('ancien');
		await expect(page.locator('.filter-sort-extra select')).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(page.locator('.filter-sort-add')).not.toHaveAttribute('open', '');
		await page.setViewportSize({ width: 1280, height: 900 });
		const compactLayout = await page.locator('.filter-panel').evaluate((element) => ({
			scrollWidth: element.scrollWidth,
			clientWidth: element.clientWidth
		}));
		expect(compactLayout.scrollWidth).toBeLessThanOrEqual(compactLayout.clientWidth + 1);
		const titles = await page.locator('.fight-row .fight-name strong').allTextContents();
		expect(titles).toHaveLength(4);
		expect(titles.slice(0, 2)).toEqual(['Grange du Tournesol Affamé', 'Caverne du Koulosse']);
	});

	test('un visiteur règle des critères, se connecte et revient sur ses filtres', async ({ page }) => {
		await page.goto('/combats');
		await page.getByRole('button', { name: 'Crâ', exact: true }).click();
		await expect(page).toHaveURL(/member=Cr%C3%A2/);
		const loginLink = page.locator('.saved-filters').getByRole('link', { name: 'Connecte-toi' });
		await expect(loginLink).toHaveAttribute('href', /^\/connexion\?next=%2Fcombats%3Fmember%3DCr%25C3%25A2$/);
		await loginLink.click();
		await expect(page).toHaveURL(/\/connexion\?next=/);
		await continueWithDiscord(page);
		await expect(page).toHaveURL(/\/combats\?member=Cr%C3%A2$/);
		await expect(page.getByRole('heading', { name: /Mes filtres enregistrés/ })).toContainText('0/30');
		await expect(page.getByLabel('Nom du filtre')).toBeVisible();
		await expect(page.locator('.result-count')).toContainText('3 combats');
	});

	test('filtrer par fourchettes, auteur tolérant aux accents et composition exacte', async ({ page }) => {
		await page.goto('/combats');
		const author = page.getByLabel('Auteur');
		await author.fill('yátomi');
		await expect(page).toHaveURL(/auteur=y%C3%A1tomi/i);
		await expect(page.locator('.result-count')).toContainText('2 combats');
		await author.fill('');
		await expect(page).toHaveURL(/\/combats$/);
		await expect(page.locator('.result-count')).toContainText('4 combats');

		const toursMin = page.getByLabel('Tours minimum');
		await expect(toursMin).toBeVisible();
		await toursMin.fill('10');
		await expect(page.locator('.result-count')).toContainText('2 combats');
		await expect(page.getByRole('link', { name: /Caverne du Koulosse/ })).toBeVisible();
		await expect(page.getByRole('link', { name: /Grange du Tournesol Affamé/ })).toBeVisible();
		await page.getByLabel('Tours maximum').fill('10');
		await expect(page.getByText('Aucun combat trouvé')).toBeVisible();
		await page.getByRole('button', { name: 'Réinitialiser' }).click();
		await expect(page).toHaveURL(/\/combats$/);
		await expect(page.locator('.result-count')).toContainText('4 combats');

		await page.getByLabel('Durée maximum en minutes').fill('5');
		await expect(page.locator('.result-count')).toContainText('1 combat');
		await expect(page.getByRole('link', { name: /Grange du Tournesol Affamé/ })).toBeVisible();
		await page.getByRole('button', { name: 'Réinitialiser' }).click();
		await expect(page.locator('.result-count')).toContainText('4 combats');

		await page.getByLabel('Niveau minimum du donjon').fill('50');
		await expect(page.locator('.result-count')).toContainText('1 combat');
		await expect(page.getByRole('link', { name: /Caverne du Koulosse/ })).toBeVisible();
		await page.getByRole('button', { name: 'Réinitialiser' }).click();
		await expect(page.locator('.result-count')).toContainText('4 combats');

		await page.getByRole('button', { name: 'Pandawa', exact: true }).click();
		await expect(page).toHaveURL(/member=Pandawa/);
		await page.getByRole('button', { name: 'Crâ', exact: true }).click();
		await expect(page).toHaveURL(/member=Cr%C3%A2/);
		await expect(page.locator('.result-count')).toContainText('1 combat');
		const composition = page.getByLabel('Composition');
		await expect(composition).toBeEnabled();
		await composition.selectOption('exacte');
		await expect(page).toHaveURL(/composition=exacte/);
		await expect(page.locator('.result-count')).toContainText('0 combat');
		await expect(page.getByText('Aucun combat trouvé')).toBeVisible();
		await page.getByRole('button', { name: 'Eniripsa', exact: true }).click();
		await expect(page).toHaveURL(/member=Eniripsa/);
		await expect(page).toHaveURL(/composition=exacte/);
		await page.getByRole('button', { name: 'Iop', exact: true }).click();
		await expect(page).toHaveURL(/member=Iop/);
		await expect(page).toHaveURL(/composition=exacte/);
		await expect(page.locator('.result-count')).toContainText('1 combat');
		await expect(page.getByRole('link', { name: /Grange du Tournesol Affamé/ })).toBeVisible();
	});

	test('une fiche publique rend le Markdown, les timecodes par titre et les captures', async ({ page }) => {
		await page.goto('/combats/' + PUBLIC_FIGHT_GRANGE_ID);
		await expect(page.locator('.detail-heading .fight-version')).toHaveText('Version 3.8.4.9');
		const detailVersionSize = await page.locator('.detail-heading .fight-version').evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize));
		expect(detailVersionSize).toBeLessThanOrEqual(13);
		await expect(page.getByRole('heading', { name: 'Vidéo' })).toHaveCount(0);
		await expect(page.getByRole('heading', { name: 'Description' })).toHaveCount(0);
		await expect(page.locator('.markdown-body')).toContainText('Combat rapide contre le Tournesol Affamé.');
		await expect(page.locator('.markdown-body strong')).toHaveText('rapide');
		await expect(page.locator('.markdown-body .md-h1')).toHaveText('Phase 1');
		await expect(page.locator('.markdown-body .md-h2')).toHaveText('Détails');
		const headingSizes = await page.evaluate(() => {
			const first = document.querySelector('.markdown-body .md-h1');
			const second = document.querySelector('.markdown-body .md-h2');
			return {
				first: first ? Number.parseFloat(getComputedStyle(first).fontSize) : 0,
				second: second ? Number.parseFloat(getComputedStyle(second).fontSize) : 0
			};
		});
		expect(headingSizes.first).toBeGreaterThan(headingSizes.second);
		expect(headingSizes.second).toBeGreaterThan(14);
		await expect(page.locator('.markdown-body .timestamp-link')).toHaveCount(2);
		const timestamps = page.locator('.timestamps-section');
		await expect(timestamps.getByRole('heading', { level: 2, name: 'Timecodes' })).toBeVisible();
		await expect(timestamps).not.toContainText(/temps fort/i);
		const playTurns = timestamps.locator('.timestamp-group', {
			has: page.getByRole('heading', { level: 3, name: 'Tours de jeu' })
		});
		await expect(playTurns.locator('.timestamp-button')).toHaveCount(2);
		const turnGeometry = await playTurns.locator('.timestamp-button').evaluateAll((buttons) =>
			buttons.map((button) => {
				const rect = button.getBoundingClientRect();
				return { left: rect.left, right: rect.right, top: rect.top };
			})
		);
		expect(Math.abs(turnGeometry[0].top - turnGeometry[1].top)).toBeLessThanOrEqual(1);
		expect(turnGeometry[1].left).toBeGreaterThan(turnGeometry[0].right - 1);
		await expect(playTurns.locator('.timestamp-button').nth(0)).toContainText('0:45');
		await expect(playTurns.locator('.timestamp-button').nth(0)).toContainText('Tour 1');
		await expect(playTurns.locator('.timestamp-button').nth(1)).toContainText('1:35');
		await expect(playTurns.locator('.timestamp-button').nth(1)).toContainText('Tour 2');
		const bossPhase = timestamps.locator('.timestamp-group', {
			has: page.getByRole('heading', { level: 3, name: 'Phase du boss' })
		});
		await expect(bossPhase.locator('.timestamp-button')).toContainText('2:30');
		await expect(bossPhase.locator('.timestamp-button')).toContainText('Boss');
		await expect(timestamps).not.toContainText(/\d{2}\/\d{2}\/\d{4}/);
		await expect(timestamps.locator('.timestamp-cross')).toHaveCount(0);
		await expect(page.locator('.screenshot-card figcaption')).toContainText('Écran de fin de combat');
		await expect.poll(() => page.locator('.screenshot-card img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
	});

	test('un avatar Discord cassé laisse un repli en initiales', async ({ page }) => {
		await page.route('**/avatar-yatomi.png', (route) => route.abort());
		await page.goto('/combats/' + PUBLIC_FIGHT_KOULOSSE_ID);
		const avatar = page.getByRole('link', { name: 'Yatomi', exact: true }).locator('.author-avatar');
		await expect(avatar).toHaveAttribute('data-initials', 'Y');
		await expect(avatar.locator('img')).toBeHidden();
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
		await expect(achievementLink).toHaveAttribute('href', '/succes/succes-koulosse');
		await achievementLink.click();
		await expect(page).toHaveURL(/\/succes\/succes-koulosse$/);
		await expect(page.getByRole('heading', { level: 1, name: 'Vaincre le Koulosse' })).toBeVisible();
		await expect(page.getByRole('link', { name: /Caverne du Koulosse/, exact: true }).first()).toBeVisible();
		await expect(page.locator('.guide-resources')).toContainText('Guide du succès Koulosse');

		await page.goto('/combats/' + PUBLIC_FIGHT_KOULOSSE_ID);
		const authorLink = page.getByRole('link', { name: 'Yatomi', exact: true });
		await expect(authorLink).toHaveAttribute('href', '/auteurs/' + PUBLIC_AUTHOR_ID);
		await expect(authorLink.locator('.author-avatar img')).toBeVisible();
		await expect(authorLink.locator('.author-avatar img')).toHaveAttribute('src', /\/avatar-yatomi\.png$/);
		await authorLink.click();
		await expect(page).toHaveURL(new RegExp('/auteurs/' + PUBLIC_AUTHOR_ID + '$'));
		await expect(page.getByRole('heading', { level: 1, name: 'Yatomi' })).toBeVisible();
		await expect(page.locator('.author-hero .author-avatar img')).toBeVisible();
		await expect(page.locator('.author-hero .author-avatar img')).toHaveAttribute('src', /\/avatar-yatomi\.png$/);
		await expect(page.getByText('2 combats publiés sur 2 donjons')).toBeVisible();
		await expect(page.locator('.author-stats > div')).toHaveCount(4);
		await expect(page.locator('.author-stats')).not.toContainText('Durée moyenne');
		await expect(page.getByRole('heading', { level: 2, name: 'Trophées' })).toHaveCount(0);
		for (const label of ['Première publication', 'Publier 5 combats', 'Vétéran', 'Explorateur', 'Polyvalent', 'Stratège']) {
			await expect(page.getByText(label)).toHaveCount(0);
		}
		await expect(page.getByRole('heading', { level: 2, name: 'Publications' })).toBeVisible();
		await expect(page.getByRole('link', { name: /Grange du Tournesol Affamé/ })).toBeVisible();
		await expect(page.getByRole('link', { name: /Caverne du Koulosse/ })).toBeVisible();
		await expect(page.locator('.section .fight-row .fight-version')).toHaveCount(2);
		const authorPublicationVersions = await page.locator('.section .fight-row .fight-version').allTextContents();
		expect(authorPublicationVersions.sort()).toEqual(['Version 3.8.3.6', 'Version 3.8.4.9']);
		await expect(page.getByText('Toi aussi, partage tes combats')).toHaveCount(0);
	});

	test('Soutenir redemande un accord expiré et tolère le blocage de Google', async ({ page }) => {
		await page.addInitScript(() => {
			localStorage.setItem('dofight-ads-consent', JSON.stringify({ choice: 'accepted', version: 2, date: new Date(Date.now() - 181 * 86400000).toISOString() }));
		});
		await page.route('https://googleads.g.doubleclick.net/**', (route) => route.abort());
		await page.route('https://pagead2.googlesyndication.com/**', (route) => route.abort());
		await page.goto('/');
		await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', { name: 'Soutenir', exact: true }).click();
		await page.getByRole('button', { name: 'Non merci' }).click();
		await expect(page.locator('script[data-dofight-adsense]')).toHaveCount(0);
		await page.getByRole('button', { name: 'Afficher les publicités' }).click();
		await expect(page.getByText('Annonce indisponible.')).toBeVisible();
		await expect(page.getByRole('link', { name: /Ouvrir le lien pour Ko-fi/ })).toBeVisible();
	});

	test('la page Soutenir affiche les liens et charge les publicités uniquement après accord', async ({ page }) => {
		const cspErrors: string[] = [];
		page.on('console', (message) => {
			if (message.type() === 'error' && message.text().includes('Content Security Policy')) cspErrors.push(message.text());
		});
		await page.route('https://googleads.g.doubleclick.net/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><p>Emplacement publicitaire simulé</p>' }));
		await page.route('https://pagead2.googlesyndication.com/**', (route) =>
			route.fulfill({
				status: 200,
				contentType: 'application/javascript',
				body: 'window.adsbygoogle = {push() { document.body.dataset.adRequests = String(Number(document.body.dataset.adRequests || 0) + 1); queueMicrotask(() => {window.googlefc.showRevocationMessage = () => { document.body.dataset.preferences = "open"; }; window.googlefc.callbackQueue.forEach(fn => fn());}); }};'
			})
		);
		await page.goto('/');
		const navSupport = page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', { name: 'Soutenir', exact: true });
		await expect(navSupport).toHaveAttribute('href', '/soutenir');
		const footerLink = page.locator('.site-footer').getByRole('link', { name: 'Soutenir Dofight' });
		await expect(footerLink).toHaveAttribute('href', '/soutenir');
		const [response] = await Promise.all([page.waitForResponse((r) => r.request().resourceType() === 'document' && r.url().endsWith('/soutenir')), footerLink.click()]);
		const csp = response?.headers()['content-security-policy'] ?? '';
		const frameSrc = csp.split('; ').find((part) => part.startsWith('frame-src ')) ?? '';
		const scriptSrc = csp.split('; ').find((part) => part.startsWith('script-src ')) ?? '';
		const styleSrc = csp.split('; ').find((part) => part.startsWith('style-src ')) ?? '';
		expect(frameSrc.split(' ')).not.toContain('https:');
		expect(frameSrc).toContain('https://googleads.g.doubleclick.net');
		expect(frameSrc).toContain('https://*.googlesyndication.com');
		expect(scriptSrc).toContain('https://pagead2.googlesyndication.com');
		expect(scriptSrc).toContain('https://fundingchoicesmessages.google.com');
		expect(scriptSrc).toContain("'nonce-");
		expect(scriptSrc).not.toContain("'unsafe-inline'");
		expect(styleSrc).not.toContain("'unsafe-inline'");
		expect(csp).toContain("frame-ancestors 'none'");
		await expect(page.getByRole('heading', { level: 1, name: 'Soutenir Dofight' })).toBeVisible();
		await expect(navSupport).toHaveAttribute('aria-current', 'page');
		await expect(page.locator('.support-ads')).toContainText('Aucune publicité n’est chargée avant ton accord');
		await expect(page.locator('.support-ads')).toContainText('Google AdSense');
		await expect(page.getByRole('heading', { level: 3, name: 'Ko-fi' })).toBeVisible();
		const kofi = page.getByRole('link', { name: /Ouvrir le lien pour Ko-fi/ });
		await expect(kofi).toHaveAttribute('href', 'https://ko-fi.com/dofight');
		await expect(kofi).toHaveAttribute('target', '_blank');
		await expect(kofi).toHaveAttribute('rel', 'noopener noreferrer');
		await expect(page.getByRole('heading', { level: 3, name: 'Cagnotte de test' })).toBeVisible();
		const donation = page.getByRole('link', { name: /Ouvrir le lien pour Cagnotte de test/ });
		await expect(donation).toHaveAttribute('href', 'https://exemple.test/cagnotte');
		await expect(donation).toHaveAttribute('target', '_blank');
		await expect(donation).toHaveAttribute('rel', 'noopener noreferrer');
		const ads = page.locator('.support-ads');
		await expect(ads.locator('iframe')).toHaveCount(0);
		await expect(ads.locator('img')).toHaveCount(0);
		await expect(ads.locator('ins.adsbygoogle')).toHaveCount(0);
		await expect(page.locator('script[data-dofight-adsense]')).toHaveCount(0);
		const hasConsentSignal = (entries: unknown[][], command: string, state: 'granted' | 'denied') =>
			entries.some((entry) => {
				const values = entry[2] as Record<string, unknown> | undefined;
				return entry[0] === 'consent' && entry[1] === command && values?.ad_storage === state && values?.ad_user_data === state && values?.ad_personalization === state;
			});
		const readConsentLayer = () => page.evaluate(() => ((window as Window & { dataLayer?: unknown[] }).dataLayer ?? []) as unknown[][]);
		expect(hasConsentSignal(await readConsentLayer(), 'default', 'denied')).toBe(true);
		await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('[style]')].filter((element) => element.id !== 'svelte-announcer' && element.getAttribute('style')?.trim()).length)).toBe(0);
		await ads.getByRole('button', { name: 'Afficher les publicités' }).click();
		await expect(page.locator('body')).toHaveAttribute('data-ad-requests', '1');
		expect(hasConsentSignal(await readConsentLayer(), 'update', 'granted')).toBe(false);
		const frame = ads.locator('iframe.support-ad-frame');
		await expect(frame).toHaveCount(1);
		await expect(frame).toHaveAttribute('title', 'Publicité partenaire');
		await expect(frame).toHaveAttribute('src', 'https://googleads.g.doubleclick.net/emplacement');
		const adUnit = ads.locator('ins.adsbygoogle');
		await expect(adUnit).toHaveCount(1);
		await expect(adUnit).toHaveAttribute('data-ad-client', 'ca-pub-1234567890123456');
		await expect(adUnit).toHaveAttribute('data-ad-slot', '1234567890');
		const adsenseScript = page.locator('script[data-dofight-adsense]');
		await expect(adsenseScript).toHaveCount(1);
		await expect(adsenseScript).toHaveAttribute('src', /pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js\?client=ca-pub-1234567890123456/);
		await page.getByRole('button', { name: 'Gérer mes préférences Google' }).click();
		await expect(page.locator('body')).toHaveAttribute('data-preferences', 'open');
		const storedConsent = await page.evaluate(() => JSON.parse(window.localStorage.getItem('dofight-ads-consent') ?? 'null'));
		expect(storedConsent).toMatchObject({ choice: 'accepted', version: 2 });
		expect(Number.isNaN(Date.parse(storedConsent.date))).toBe(false);
		await page.reload();
		await expect(page.locator('.support-ads iframe.support-ad-frame')).toHaveCount(1);
		await expect(page.locator('.support-ads ins.adsbygoogle')).toHaveCount(1);
		await page.locator('.support-ads').getByRole('button', { name: 'Masquer les publicités' }).click();
		await expect(page.locator('.support-ads iframe')).toHaveCount(0);
		await expect(page.locator('.support-ads ins.adsbygoogle')).toHaveCount(0);
		await expect(page.locator('.support-ads')).toContainText('Publicités masquées');
		await expect.poll(() => page.evaluate(() => JSON.parse(window.localStorage.getItem('dofight-ads-consent') ?? 'null'))).toMatchObject({ choice: 'refused', version: 2 });
		await expect.poll(async () => hasConsentSignal(await readConsentLayer(), 'update', 'denied')).toBe(true);
		expect(cspErrors).toEqual([]);
		const [libraryResponse] = await Promise.all([page.waitForResponse((r) => r.request().resourceType() === 'document' && r.url().endsWith('/combats')), page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', { name: 'Combats' }).click()]);
		const libraryCsp = libraryResponse?.headers()['content-security-policy'] ?? '';
		const libraryFrameSrc = libraryCsp.split('; ').find((part) => part.startsWith('frame-src ')) ?? '';
		const libraryScriptSrc = libraryCsp.split('; ').find((part) => part.startsWith('script-src ')) ?? '';
		const libraryStyleSrc = libraryCsp.split('; ').find((part) => part.startsWith('style-src ')) ?? '';
		expect(libraryFrameSrc.split(' ')).not.toContain('https:');
		expect(libraryScriptSrc).not.toContain('googlesyndication');
		expect(libraryScriptSrc).not.toContain("'unsafe-inline'");
		expect(libraryStyleSrc).not.toContain("'unsafe-inline'");
		expect(libraryScriptSrc).toContain("'nonce-");
		await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('[style]')].filter((element) => element.id !== 'svelte-announcer' && element.getAttribute('style')?.trim()).length)).toBe(0);
		expect(cspErrors).toEqual([]);
		await expect(page.locator('.support-ads')).toHaveCount(0);
		await expect(page.locator('iframe')).toHaveCount(0);
		await expect(page.locator('ins.adsbygoogle')).toHaveCount(0);
	});

	test('l’accueil mène aux combats et les pages publiques principales répondent', async ({ page }) => {
		await page.goto('/');
		await expect(page.locator('body')).not.toContainText(/démo/i);
		await expect(page.locator('.hero-art-character')).toHaveCount(3);
		await expect(page.locator('.hero-art-character').first()).toBeVisible();
		await expect(page.locator('.hero-art-boss')).toBeVisible();
		await page
			.getByRole('link', { name: /Tous les combats/ })
			.first()
			.click();
		await expect(page).toHaveURL(/\/combats$/);
		await page.goto('/statistiques');
		await expect(page.locator('main .page-heading')).toHaveCount(0);
		await expect(page.locator('body')).not.toContainText(/démo/i);
		await expect(page.getByText('Démos exclues')).toHaveCount(0);
		await expect(page.getByRole('heading', { level: 2, name: 'Donjons les plus publiés' })).toBeVisible();
		await expect(page.locator('main h2 img')).toHaveCount(0);
		await expect(page.getByRole('heading', { level: 2, name: 'Durée moyenne par succès' })).toBeVisible();
		await expect(page.locator('table .bar-label > img').first()).toBeVisible();
		await expect(page.getByRole('heading', { level: 2, name: 'Durée moyenne par taille de groupe' })).toBeVisible();
		await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('[style]')].filter((element) => element.id !== 'svelte-announcer' && element.getAttribute('style')?.trim()).length)).toBe(0);
		await page.goto('/publier');
		await expect(page.locator('main .page-heading')).toHaveCount(0);
		await expect(page.getByText('Connecte-toi pour publier ton combat.')).toBeVisible();
	});

	test('pages guides, palmarès et graphique d’évolution des publications', async ({ page }) => {
		await page.goto('/guides');
		await expect(page).toHaveTitle('Guides — Dofight');
		await expect(page.locator('main .page-heading')).toHaveCount(0);
		await expect(page.locator('h1.sr-only')).toHaveText('Guides');
		await expect(page.locator('body')).not.toContainText('Retrouve les meilleurs combats par donjon');
		await expect(page.locator('main .guide-card')).toHaveCount(4);
		await expect(page.locator('.guide-hub-bosses img').first()).toBeVisible();
		await expect(page.locator('.guide-hub-character')).toHaveCount(6);
		await expect(page.locator('.guide-hub-achievement')).toHaveCount(3);
		await expect(page.getByRole('link', { name: /Donjons/ })).toHaveAttribute('href', '/donjons');
		await expect(page.getByRole('link', { name: /Classes/ })).toHaveAttribute('href', '/classes');
		await expect(page.getByRole('link', { name: /Succès/ })).toHaveAttribute('href', '/succes');
		await expect(page.locator('main').getByRole('link', { name: /Palmarès/ })).toHaveAttribute('href', '/palmares');
		for (const href of ['/statistiques', '/combats']) {
			await expect(page.locator('main').locator(`a[href^="${href}"]`)).toHaveCount(0);
		}

		await page.goto('/donjons');
		await expect(page.getByRole('heading', { level: 1, name: 'Donjons' })).toBeVisible();
		await expect(page.getByRole('link', { name: /Expédition/ })).toHaveCount(0);
		await page.getByLabel('Rechercher un donjon ou un boss').fill('Koulosse');
		await page.getByRole('button', { name: 'Rechercher' }).click();
		await expect(page).toHaveURL(/\/donjons\?q=Koulosse/);
		await expect(page.getByRole('link', { name: /Caverne du Koulosse/ })).toBeVisible();
		await expect(page.locator('.dungeon-card-bosses img').first()).toBeVisible();
		await expect(page.getByRole('link', { name: /Grange du Tournesol Affamé/ })).toHaveCount(0);
		await page.goto('/donjons?q=introuvable');
		await expect(page.getByText('Aucun donjon trouvé pour cette recherche.')).toBeVisible();
		await page.goto('/donjons');
		const expeditionSearch = await page.request.get('/api/dungeons?q=Exp%C3%A9dition');
		expect(expeditionSearch.ok()).toBe(true);
		expect(await expeditionSearch.json()).toEqual({ dungeons: [], total: 0 });
		const expeditionDetails = await page.request.get('/api/dungeons/expedition-test');
		expect(expeditionDetails.status()).toBe(404);
		const expeditionPage = await page.goto('/donjons/expedition-test');
		expect(expeditionPage?.status()).toBe(404);
		await expect(page.getByRole('heading', { level: 1, name: 'Page introuvable' })).toBeVisible();
		await page.goto('/donjons');
		await page.getByRole('link', { name: /Grange du Tournesol Affamé/ }).click();
		await expect(page).toHaveURL(/\/donjons\/grange-du-tournesol$/);
		await expect(page.getByRole('heading', { level: 1, name: 'Grange du Tournesol Affamé' })).toBeVisible();
		await expect(page.locator('.boss-showcase-art img')).toBeVisible();
		await expect(page.locator('.detail-achievements .achievement-chip img')).toBeVisible();
		await expect(page.getByRole('heading', { level: 2, name: 'Meilleurs combats' })).toBeVisible();
		await expect(page.locator('.best-fight-list')).toContainText('Grange du Tournesol Affamé');
		await expect(page.getByRole('link', { name: 'Tous les combats du donjon' })).toHaveAttribute('href', '/combats?donjon=grange-du-tournesol');
		await page.getByRole('link', { name: 'Moins de tours', exact: true }).click();
		await expect(page).toHaveURL(/critere=tours/);
		await expect(page.getByRole('heading', { level: 2, name: 'Conseils des joueurs' })).toBeVisible();
		await expect(page.locator('.guide-section')).toContainText('Astuce boss');
		await expect(page.locator('.guide-section .guide-entry-meta .author-avatar img').first()).toBeVisible();
		await expect(page.locator('.guide-section .guide-entry-meta .author-avatar img').first()).toHaveAttribute('src', /\/avatar-yatomi\.png$/);
		await expect(page.locator('.guide-resources a[href="https://exemple.test/guide-grange"]')).toHaveAttribute('target', '_blank');
		await expect(page.getByText('Connecte-toi pour proposer un conseil ou une ressource.')).toBeVisible();

		await page.goto('/classes');
		await expect(page.getByRole('heading', { level: 1, name: 'Classes' })).toBeVisible();
		await expect(page.locator('.class-card-head').first()).toBeVisible();
		await page.getByRole('link', { name: /Crâ/ }).click();
		await expect(page).toHaveURL(/\/classes\/cra$/);
		await expect(page.getByRole('heading', { level: 1, name: 'Crâ' })).toBeVisible();
		await expect(page.locator('.class-hero-head img')).toBeVisible();
		await expect(page.getByRole('link', { name: /Tous les combats avec Crâ/ })).toHaveAttribute('href', '/combats?member=Cr%C3%A2');
		await expect(page.locator('.guide-section')).toContainText('Positionnement du Crâ');
		await expect(page.locator('.best-fight-list')).toContainText('Caverne du Koulosse');

		await page.goto('/succes');
		await expect(page.getByRole('heading', { level: 1, name: 'Succès' })).toBeVisible();
		await expect(page.locator('.achievement-card img').first()).toBeVisible();
		const successSearch = page.locator('form.guide-search');
		const successInput = successSearch.locator('input[name="q"]');
		const successButton = successSearch.getByRole('button', { name: 'Rechercher' });
		const [successInputBox, successButtonBox] = await Promise.all([successInput.boundingBox(), successButton.boundingBox()]);
		expect(successInputBox).not.toBeNull();
		expect(successButtonBox).not.toBeNull();
		expect(successButtonBox!.x).toBeGreaterThan(successInputBox!.x + successInputBox!.width);
		expect(successButtonBox!.y).toBeLessThan(successInputBox!.y + successInputBox!.height);
		expect(await successInput.evaluate((element) => getComputedStyle(element).minHeight)).toBe('44px');
		await page.getByLabel('Rechercher un succès ou un donjon').fill('Koulosse');
		await page.getByRole('button', { name: 'Rechercher' }).click();
		await expect(page).toHaveURL(/q=Koulosse/);
		await page.getByRole('link', { name: /Vaincre le Koulosse/ }).click();
		await expect(page).toHaveURL(/\/succes\/succes-koulosse$/);
		await expect(page.getByRole('heading', { level: 1, name: 'Vaincre le Koulosse' })).toBeVisible();
		await expect(page.locator('.achievement-hero-icon img')).toBeVisible();
		await expect(page.getByRole('link', { name: 'Caverne du Koulosse' }).first()).toHaveAttribute('href', '/donjons/caverne-du-koulosse');

		await page.goto('/succes?page=999');
		await expect(page).toHaveURL(/\/succes$/);
		await expect(page.getByRole('link', { name: /Vaincre le Koulosse/ })).toBeVisible();
		await page.goto('/donjons/grange-du-tournesol?page=999');
		await expect(page).toHaveURL(/\/donjons\/grange-du-tournesol$/);
		await expect(page.getByRole('heading', { level: 2, name: 'Meilleurs combats' })).toBeVisible();
		await page.goto('/succes/succes-koulosse?page=999&critere=tours');
		await expect(page).toHaveURL(/\/succes\/succes-koulosse\?critere=tours$/);
		await expect(page.locator('.best-fight-list')).toContainText('Caverne du Koulosse');

		await page.goto('/palmares?periode=all');
		await expect(page.locator('main .page-heading')).toHaveCount(0);
		await expect(page.locator('h1.sr-only')).toHaveText('Palmarès des contributeurs');
		await expect(page.locator('body')).not.toContainText('Classement par nombre de combats publiés sur la période');
		await expect(page.getByRole('heading', { level: 2, name: 'Classement complet — Tout temps' })).toBeVisible();
		await expect(page.locator('.leaderboard-table')).toContainText('Yatomi');
		await expect(page.locator('.leaderboard-table')).toContainText('2');
		await expect(page.locator('.leaderboard-table .author-avatar img').first()).toBeVisible();
		await expect(page.locator('.podium-card .author-avatar img').first()).toBeVisible();
		await expect(page.locator('.badge-holder-table .author-avatar img').first()).toBeVisible();
		await expect(page.locator('.badge-holder-table .badge-boss-icon').first()).toBeVisible();

		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto('/statistiques');
		await expect(page.getByRole('heading', { level: 2, name: 'Évolution des publications' })).toBeVisible();
		await expect(page.locator('.timeline-chart .timeline-line')).toHaveCount(1);
		await expect(page.locator('.timeline-chart .timeline-line')).toHaveAttribute('d', /^M/);
		await expect(page.locator('.timeline-chart .timeline-bar')).toHaveCount(0);
		await expect(page.locator('.timeline-surface')).toHaveCount(1);
		await expect(page.locator('.timeline-panel')).not.toContainText('Voir les données du graphique');
		await expect(page.locator('.timeline-panel')).not.toContainText('Nombre de combats publiés');
		await expect(page.locator('.timeline-panel')).toContainText('Moyenne');
		await expect(page.locator('.timeline-chart')).toHaveAttribute('aria-label', /30 jours.*maximum/);
		const layout = await page.evaluate(() => {
			const panel = document.querySelector('.timeline-panel')!.getBoundingClientRect();
			const chart = document.querySelector('.timeline-chart')!.getBoundingClientRect();
			return { panelWidth: panel.width, chartHeight: chart.height };
		});
		expect(layout.panelWidth).toBeLessThanOrEqual(780);
		expect(layout.chartHeight).toBeLessThanOrEqual(200);
		await page.locator('.timeline-surface').focus();
		await expect(page.locator('.timeline-readout')).toBeVisible();
		await page.keyboard.press('Home');
		await expect(page.locator('.timeline-readout')).toContainText('0 publication');
		await page.locator('.timeline-surface').hover({ position: { x: 20, y: 40 } });
		await expect(page.locator('.timeline-readout')).toBeVisible();
		await page.getByRole('link', { name: '24 heures' }).click();
		await expect(page).toHaveURL(/periode=24h/);
		await expect(page.locator('.timeline-chart')).toHaveAttribute('aria-label', /24 heures/);
		await page.getByRole('link', { name: '365 jours' }).click();
		await expect(page).toHaveURL(/periode=365d/);
		await expect(page.locator('.timeline-chart')).toHaveAttribute('aria-label', /365 jours/);
		await expect(page.locator('.timeline-surface')).toHaveCount(1);
	});

	test('les badges d’un donjon affichent les records généraux et par classe', async ({ page }) => {
		await page.goto('/donjons/grange-du-tournesol');
		await expect(page.getByRole('heading', { level: 2, name: 'Badges du donjon' })).toBeVisible();
		const generalBadge = (id: string) => page.locator(`.dungeon-badge-card[data-badge="${id}"]`);
		const classCard = (id: string) => page.locator(`.dungeon-class-card[data-class="${id}"]`);

		const fastest = generalBadge('fastest');
		await expect(fastest.getByRole('heading', { level: 4, name: 'Combat le plus rapide' })).toBeVisible();
		await expect(fastest).toContainText('4 min');
		await expect(fastest).toContainText('8 tours · 4 personnages');
		await expect(fastest.locator('.fight-version')).toHaveText('Version 3.8.4.9');
		await expect(fastest.getByRole('link', { name: 'Voir le combat : Combat le plus rapide' })).toHaveAttribute('href', '/combats/' + PUBLIC_FIGHT_GRANGE_ID);
		await expect(fastest.getByRole('link', { name: 'Yatomi' })).toHaveAttribute('href', '/auteurs/' + PUBLIC_AUTHOR_ID);
		await expect(fastest.locator('.author-avatar img')).toBeVisible();
		await expect(fastest.locator('.author-avatar img')).toHaveAttribute('src', /\/avatar-yatomi\.png$/);

		const fastestSolo = generalBadge('fastest_solo');
		await expect(fastestSolo).toContainText('6 min 30 s');
		await expect(fastestSolo).toContainText('9 tours · Iop');
		await expect(fastestSolo.getByRole('link', { name: 'Voir le combat : Combat le plus rapide en solo' })).toHaveAttribute('href', '/combats/' + PUBLIC_FIGHT_GRANGE_SOLO_IOP_ID);
		await expect(fastestSolo.getByRole('link', { name: 'Soliste E2E' })).toHaveAttribute('href', '/auteurs/' + PUBLIC_SOLO_AUTHOR_ID);

		const lowestSolo = generalBadge('lowest_level_solo');
		await expect(lowestSolo).toContainText('Niveau 180');
		await expect(lowestSolo).toContainText('7 min · 14 tours · Crâ');
		await expect(lowestSolo.getByRole('link', { name: 'Voir le combat : Solo au niveau le plus bas' })).toHaveAttribute('href', '/combats/' + PUBLIC_FIGHT_GRANGE_SOLO_CRA_ID);

		const fewestTurnsSolo = generalBadge('fewest_turns_solo');
		await expect(fewestTurnsSolo.getByRole('heading', { level: 4, name: 'Moins de tours en solo' })).toBeVisible();
		await expect(fewestTurnsSolo).toContainText('9 tours');
		await expect(fewestTurnsSolo).toContainText('6 min 30 s · Iop');
		await expect(fewestTurnsSolo.getByRole('link', { name: 'Voir le combat : Moins de tours en solo' })).toHaveAttribute('href', '/combats/' + PUBLIC_FIGHT_GRANGE_SOLO_IOP_ID);

		const fewestTurnsGroup = generalBadge('fewest_turns_group');
		await expect(fewestTurnsGroup.getByRole('heading', { level: 4, name: 'Moins de tours en groupe' })).toBeVisible();
		await expect(fewestTurnsGroup).toContainText('8 tours');
		await expect(fewestTurnsGroup).toContainText('4 min · 4 personnages');
		await expect(fewestTurnsGroup.getByRole('link', { name: 'Voir le combat : Moins de tours en groupe' })).toHaveAttribute('href', '/combats/' + PUBLIC_FIGHT_GRANGE_ID);
		await expect(fewestTurnsGroup.getByRole('link', { name: 'Yatomi' })).toHaveAttribute('href', '/auteurs/' + PUBLIC_AUTHOR_ID);

		const cra = classCard('cra');
		await expect(cra.getByRole('heading', { level: 4, name: 'Crâ' })).toBeVisible();
		await expect(cra).toContainText('Le plus rapide en solo');
		await expect(cra.locator('.fight-version').first()).toHaveText('Version 3.8.4.9');
		await expect(cra).toContainText('7 min');
		await expect(cra).toContainText('14 tours · Solo');
		await expect(cra.getByRole('link', { name: 'Voir le combat : record de vitesse solo Crâ' })).toHaveAttribute('href', '/combats/' + PUBLIC_FIGHT_GRANGE_SOLO_CRA_ID);
		await expect(cra.locator('.author-avatar img').first()).toBeVisible();
		await expect(cra.locator('.author-avatar img').first()).toHaveAttribute('src', /\/avatar-soliste\.png$/);
		await expect(cra).toContainText('Niveau 180');
		await expect(cra.getByRole('link', { name: 'Voir le combat : niveau le plus bas en solo Crâ' })).toHaveAttribute('href', '/combats/' + PUBLIC_FIGHT_GRANGE_SOLO_CRA_ID);
		await expect(cra).toContainText('Moins de tours en solo');
		await expect(cra).toContainText('14 tours');
		await expect(cra.getByRole('link', { name: 'Voir le combat : moins de tours en solo Crâ' })).toHaveAttribute('href', '/combats/' + PUBLIC_FIGHT_GRANGE_SOLO_CRA_ID);
		await expect(fastest).toHaveAttribute('data-badge-kind', 'general');
		await expect(cra).toHaveAttribute('data-badge-kind', 'class');
		const generalBadgeColor = await fastest.locator('.dungeon-badge-result strong').evaluate((element) => getComputedStyle(element).color);
		const classBadgeColor = await cra
			.locator('.dungeon-class-record strong')
			.first()
			.evaluate((element) => getComputedStyle(element).color);
		const generalBadgeChannels = generalBadgeColor.match(/\d+/g)!.map(Number);
		const classBadgeChannels = classBadgeColor.match(/\d+/g)!.map(Number);
		expect(generalBadgeChannels[0]).toBeGreaterThan(generalBadgeChannels[1]);
		expect(generalBadgeChannels[2]).toBeGreaterThan(generalBadgeChannels[1]);
		expect(classBadgeChannels[2]).toBeGreaterThan(classBadgeChannels[0]);
		expect(classBadgeChannels[2]).toBeGreaterThan(classBadgeChannels[1]);

		const iop = classCard('iop');
		await expect(iop.getByRole('link', { name: 'Voir le combat : record de vitesse solo Iop' })).toHaveAttribute('href', '/combats/' + PUBLIC_FIGHT_GRANGE_SOLO_IOP_ID);
		await expect(iop).toContainText('Niveau 195');
		await expect(iop.getByRole('link', { name: 'Voir le combat : niveau le plus bas en solo Iop' })).toHaveAttribute('href', '/combats/' + PUBLIC_FIGHT_GRANGE_SOLO_IOP_ID);
		await expect(iop).toContainText('Moins de tours en solo');
		await expect(iop).toContainText('9 tours');
		await expect(iop.getByRole('link', { name: 'Voir le combat : moins de tours en solo Iop' })).toHaveAttribute('href', '/combats/' + PUBLIC_FIGHT_GRANGE_SOLO_IOP_ID);
		await expect(page.locator('.dungeon-class-card')).toHaveCount(2);
		await expect(classCard('pandawa')).toHaveCount(0);

		await page.goto('/donjons/caverne-du-koulosse');
		await expect(page.getByRole('heading', { level: 2, name: 'Badges du donjon' })).toBeVisible();
		await expect(generalBadge('fastest')).toContainText('6 min');
		await expect(generalBadge('fastest_solo')).toContainText('Aucun combat publié pour ce badge.');
		await expect(generalBadge('lowest_level_solo')).toContainText('Aucun combat publié pour ce badge.');
		await expect(generalBadge('fewest_turns_solo')).toContainText('Aucun combat publié pour ce badge.');
		await expect(generalBadge('fewest_turns_group')).toContainText('12 tours');
		await expect(generalBadge('fewest_turns_group')).toContainText('6 min · 3 personnages');
		await expect(page.locator('.dungeon-class-card')).toHaveCount(0);
		await expect(page.locator('.dungeon-badges-group').nth(1)).toContainText('Aucun badge par classe pour le moment.');

		await page.goto('/combats');
		const grangeRow = page.locator(`a.fight-row[href="/combats/${PUBLIC_FIGHT_GRANGE_ID}"]`);
		await expect(grangeRow).toContainText('Plus rapide');
		await expect(grangeRow).toContainText('Moins de tours en groupe');
		const iopRow = page.locator(`a.fight-row[href="/combats/${PUBLIC_FIGHT_GRANGE_SOLO_IOP_ID}"]`);
		const iopRowBadges = iopRow.locator('.fight-badge');
		await expect(iopRowBadges).toHaveCount(5);
		expect(await iopRowBadges.evaluateAll((badges) => badges.map((badge) => badge.getAttribute('data-badge-kind')))).toEqual(['general', 'general', 'class', 'class', 'class']);
		const generalPillColor = await iopRowBadges.first().evaluate((element) => getComputedStyle(element).color);
		const classPillColor = await iopRowBadges.nth(2).evaluate((element) => getComputedStyle(element).color);
		const generalPillChannels = generalPillColor.match(/\d+/g)!.map(Number);
		const classPillChannels = classPillColor.match(/\d+/g)!.map(Number);
		expect(generalPillChannels[0]).toBeGreaterThan(generalPillChannels[1]);
		expect(generalPillChannels[2]).toBeGreaterThan(generalPillChannels[1]);
		expect(classPillChannels[2]).toBeGreaterThan(classPillChannels[0]);
		expect(classPillChannels[2]).toBeGreaterThan(classPillChannels[1]);
		await page.goto('/combats/' + PUBLIC_FIGHT_GRANGE_ID);
		const detailBadges = page.locator('.detail-badges');
		await expect(detailBadges).toContainText('Badges de ce combat');
		await expect(detailBadges).toContainText('Plus rapide');
		await expect(detailBadges).toContainText('Moins de tours en groupe');
		expect(await detailBadges.locator('.fight-badge').evaluateAll((badges) => badges.map((badge) => badge.getAttribute('data-badge-kind')))).toEqual(['general', 'general']);

		await page.goto('/auteurs/' + PUBLIC_AUTHOR_ID);
		await expect(page.getByRole('heading', { level: 2, name: 'Badges de donjon' })).toBeVisible();
		const authorBadges = page.locator('.author-dungeon-badges');
		await expect(authorBadges).toContainText('Plus rapide');
		await expect(authorBadges).toContainText('Version 3.8.4.9');
		await expect(authorBadges).toContainText('Version 3.8.3.6');
		await expect(authorBadges).toContainText('Grange du Tournesol Affamé');
		await expect(authorBadges).toContainText('Caverne du Koulosse');
		await expect(authorBadges.locator('.badge-boss-icon').first()).toBeVisible();
		await expect(authorBadges.getByRole('link', { name: /Plus rapide/ }).first()).toHaveAttribute('href', /^\/combats\//);
		const authorBadgeColors = await authorBadges.locator('.fight-badge').evaluateAll((badges) => badges.map((badge) => ({ kind: badge.getAttribute('data-badge-kind'), color: getComputedStyle(badge).color })));
		expect(authorBadgeColors.length).toBeGreaterThan(0);
		for (const { kind, color } of authorBadgeColors) {
			const [red, green, blue] = color.match(/\d+/g)!.map(Number);
			if (kind === 'general') {
				expect(red).toBeGreaterThan(green);
				expect(blue).toBeGreaterThan(green);
			} else {
				expect(kind).toBe('class');
				expect(blue).toBeGreaterThan(red);
				expect(blue).toBeGreaterThan(green);
			}
		}
		expect(
			await authorBadges.locator('.author-badge-item .fight-badges').evaluateAll((lists) =>
				lists.every((list) => {
					const kinds = [...list.querySelectorAll('.fight-badge')].map((badge) => badge.getAttribute('data-badge-kind'));
					return kinds.every((kind, index) => index === 0 || kinds[index - 1] !== 'class' || kind !== 'general');
				})
			)
		).toBe(true);

		await page.goto('/palmares?periode=all');
		await expect(page.getByRole('heading', { level: 2, name: 'Palmarès des badges de donjon' })).toBeVisible();
		const badgeTable = page.locator('.badge-holder-table');
		await expect(badgeTable).toContainText('Yatomi');
		await expect(badgeTable).toContainText('Soliste E2E');
		await expect(badgeTable).toContainText('Plus rapide solo · Crâ');
		await expect(badgeTable).toContainText('Moins de tours solo · Crâ');
		await expect(badgeTable).toContainText('Moins de tours solo · Iop');
		await expect(badgeTable).toContainText('Moins de tours en groupe');
		await expect(badgeTable).toContainText('Caverne du Koulosse');
		await expect(badgeTable).toContainText('Version 3.8.4.9');
		await expect(badgeTable).toContainText('Version 3.8.3.6');
		expect(
			await badgeTable.locator('.badge-holder-records').evaluateAll((lists) =>
				lists.every((list) => {
					const kinds = [...list.querySelectorAll('.badge-holder-record')].map((record) => record.getAttribute('data-badge-kind'));
					return kinds.every((kind, index) => index === 0 || kinds[index - 1] !== 'class' || kind !== 'general');
				})
			)
		).toBe(true);
		const holderRecordColors = await badgeTable.locator('.badge-holder-record').evaluateAll((records) =>
			records.map((record) => ({
				kind: record.getAttribute('data-badge-kind'),
				color: getComputedStyle(record.querySelector('a')!).color
			}))
		);
		expect(holderRecordColors.length).toBeGreaterThan(0);
		for (const { kind, color } of holderRecordColors) {
			const [red, green, blue] = color.match(/\d+/g)!.map(Number);
			if (kind === 'general') {
				expect(red).toBeGreaterThan(green);
				expect(blue).toBeGreaterThan(green);
			} else {
				expect(kind).toBe('class');
				expect(blue).toBeGreaterThan(red);
				expect(blue).toBeGreaterThan(green);
			}
		}

		await page.goto('/combats?donjon=grange-du-tournesol&tri=badges-desc');
		await expect(page.locator('.filter-sort-label select')).toHaveValue('badges-desc');
		await expect(page.locator('.fight-row').first()).toHaveAttribute('href', '/combats/' + PUBLIC_FIGHT_GRANGE_SOLO_IOP_ID);
		await page.goto('/combats?donjon=grange-du-tournesol&tri=badges-asc');
		await expect(page.locator('.filter-sort-label select')).toHaveValue('badges-asc');
		await expect(page.locator('.fight-row').first()).toHaveAttribute('href', '/combats/' + PUBLIC_FIGHT_GRANGE_ID);

		const apiSearch = await page.request.get('/api/combats/search?tri=badges-desc');
		expect(apiSearch.ok()).toBe(true);
		const apiPayload = await apiSearch.json();
		expect(apiPayload.fights[0].id).toBe(PUBLIC_FIGHT_GRANGE_SOLO_IOP_ID);
		expect(apiPayload.fights[0].badges).toEqual(expect.arrayContaining([expect.objectContaining({ badge_type: 'fastest_solo', encounter_id: 'grange-du-tournesol' }), expect.objectContaining({ badge_type: 'fewest_turns_solo' }), expect.objectContaining({ badge_type: 'class_fastest', class_name: 'Iop' }), expect.objectContaining({ badge_type: 'class_fewest_turns', class_name: 'Iop' })]));
		const apiBadgeTypes = apiPayload.fights[0].badges.map((badge: { badge_type: string }) => badge.badge_type);
		expect(apiBadgeTypes.slice(0, 2)).toEqual(['fastest_solo', 'fewest_turns_solo']);
		expect(apiBadgeTypes.slice(2)).toHaveLength(3);
		expect(apiBadgeTypes.slice(2).every((type: string) => type.startsWith('class_'))).toBe(true);
		expect(apiBadgeTypes.slice(2)).toEqual(expect.arrayContaining(['class_fastest', 'class_lowest_level', 'class_fewest_turns']));
	});

	test('les badges ne décalent pas les classes dans la bibliothèque', async ({ page }) => {
		const measureTeams = () =>
			page.locator('.fight-row').evaluateAll((rows) =>
				rows.map((row) => {
					const rowBox = row.getBoundingClientRect();
					const teamBox = row.querySelector('.team')!.getBoundingClientRect();
					return { x: Math.round(teamBox.x), y: Math.round(teamBox.y - rowBox.y) };
				})
			);
		const expectStable = (before: { x: number; y: number }[], after: { x: number; y: number }[]) => {
			expect(after).toHaveLength(before.length);
			for (const [index, position] of before.entries()) {
				expect(Math.abs(after[index].x - position.x)).toBeLessThanOrEqual(1);
				expect(Math.abs(after[index].y - position.y)).toBeLessThanOrEqual(1);
			}
		};
		for (const viewport of [
			{ width: 1440, height: 900 },
			{ width: 1024, height: 900 },
			{ width: 901, height: 900 },
			{ width: 390, height: 844 }
		]) {
			await page.setViewportSize(viewport);
			await page.goto('/combats');
			await expect(page.locator('.fight-row .fight-badges').first()).toBeVisible();
			const withBadges = await measureTeams();
			await page.locator('.fight-row .fight-badges').evaluateAll((nodes) => {
				nodes.forEach((node) => node.remove());
			});
			expectStable(withBadges, await measureTeams());
		}
	});

	test('les liens de connexion ramènent à la page d’origine', async ({ page }) => {
		await page.goto(`/combats/${PUBLIC_FIGHT_GRANGE_ID}`);
		const fightNext = `/connexion?next=${encodeURIComponent(`/combats/${PUBLIC_FIGHT_GRANGE_ID}`)}`;
		await expect(page.getByRole('link', { name: /Ajouter aux favoris/ })).toHaveAttribute('href', fightNext);
		await expect(page.locator('.timestamps-section').getByRole('link', { name: 'Connecte-toi' })).toHaveAttribute('href', fightNext);
		await expect(page.locator('.report-panel a[href^="/connexion"]')).toHaveAttribute('href', fightNext);
		await page.goto(`/auteurs/${PUBLIC_AUTHOR_ID}`);
		await expect(page.getByRole('link', { name: 'Connecte-toi pour suivre' })).toHaveAttribute('href', `/connexion?next=${encodeURIComponent(`/auteurs/${PUBLIC_AUTHOR_ID}`)}`);
		await page.goto('/donjons/grange-du-tournesol');
		await expect(page.locator('.guide-section').getByRole('link', { name: 'Connecte-toi' })).toHaveAttribute('href', `/connexion?next=${encodeURIComponent('/donjons/grange-du-tournesol')}`);
		await page.goto('/publier');
		await expect(page.getByRole('link', { name: 'Se connecter' })).toHaveAttribute('href', `/connexion?next=${encodeURIComponent('/publier')}`);
	});

	test('l’export des données exige une connexion', async ({ request }) => {
		const response = await request.get('/compte/export');
		expect(response.status()).toBe(401);
	});
});
