import { spawn, type ChildProcess } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { offlineEnvKeys } from './env';
import { MOCK_URL, PUBLIC_AUTHOR_ID, PUBLIC_FIGHT_GRANGE_ID, TEST_FIGHT_ID, TEST_USER, startMockSupabase, type MockSupabase } from './mock-supabase';
import { continueWithGoogle, expectAccessible } from './support';
import { LARGE_SCREENSHOT_PNG, TINY_PNG } from './image-fixtures';

const APP_PORT = 4174;
const APP_URL = `http://127.0.0.1:${APP_PORT}`;

let mock: MockSupabase;
const servers: ChildProcess[] = [];
const SECOND_URL = 'http://127.0.0.1:4189';

test.describe('parcours authentifiés avec Supabase simulé', () => {
	test.beforeAll(async () => {
		mock = await startMockSupabase();
		const env: NodeJS.ProcessEnv = { ...process.env };
		for (const key of offlineEnvKeys) env[key] = '';
		env.SUPABASE_URL = MOCK_URL;
		env.SUPABASE_PUBLISHABLE_KEY = 'test-anon-key';
		env.ADSENSE_CMP_CERTIFIED = 'true';
		let output = '';
		await Promise.all(
			[APP_PORT, 4189].map(async (port) => {
				const preview = spawn('npm', ['run', 'preview', '--', '--host', '127.0.0.1', '--port', String(port), '--bypass-lock'], {
					cwd: process.cwd(),
					env,
					stdio: ['ignore', 'pipe', 'pipe']
				});
				servers.push(preview);
				preview.stdout?.on('data', (chunk) => {
					output += String(chunk);
				});
				preview.stderr?.on('data', (chunk) => {
					output += String(chunk);
				});
				preview.on('exit', (code) => {
					output += `\n[preview exit ${code}]`;
				});
				const deadline = Date.now() + 30_000;
				let detail = '';
				while (Date.now() < deadline && preview.exitCode === null) {
					try {
						const response = await fetch(`http://127.0.0.1:${port}/api/health`);
						if (response.ok) return;
						detail = `HTTP ${response.status} ${await response.text()}`;
					} catch (error) {
						detail = String(error);
					}
					await new Promise((resolve) => setTimeout(resolve, 200));
				}
				throw new Error(`Le serveur de prévisualisation authentifié n’a pas démarré (${detail}). ${output}`);
			})
		);
	});

	test.afterAll(async () => {
		for (const preview of servers)
			if (preview.exitCode === null) {
				preview.kill('SIGTERM');
				await new Promise<void>((resolve) => {
					const timer = setTimeout(() => {
						preview.kill('SIGKILL');
						resolve();
					}, 3000);
					preview.once('exit', () => {
						clearTimeout(timer);
						resolve();
					});
				});
			}
		await mock?.close();
	});

	test('se connecter, publier un combat puis modifier sa publication', async ({ page, browser }) => {
		test.slow();
		await page.goto(`${APP_URL}/connexion`);
		await expect(page.locator('main .page-heading')).toHaveCount(0);
		await expect(page.getByRole('button', { name: 'Continuer avec Google' })).toBeVisible();
		await expect(page.locator('input[type="email"], input[type="password"]')).toHaveCount(0);
		await continueWithGoogle(page);

		await expect(page).toHaveURL(`${APP_URL}/compte`);
		await expect(page.locator('main .page-heading')).toHaveCount(0);
		await expect(page.locator('.profile-account-head .author-avatar img')).toBeVisible();
		await expect(page.locator('.profile-account-head .author-avatar img')).toHaveAttribute('src', /\/avatar-test\.png$/);
		await expect(page.locator('input[type="email"], input[type="password"]')).toHaveCount(0);
		await expect(page.getByLabel('Pseudo public')).toHaveValue(TEST_USER.displayName);
		await expect(page.getByRole('link', { name: 'Voir mon profil public' })).toBeVisible();
		await expect(page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', { name: 'Administration' })).toHaveCount(0);
		await expect(page.getByRole('heading', { name: /Mes favoris/ })).toBeVisible();
		await expect(page.getByText('0 combats favoris')).toBeVisible();
		await expect(page.getByRole('link', { name: 'Exporter mes données (JSON)' })).toBeVisible();
		const exportResponse = await page.request.get(`${APP_URL}/compte/export`);
		expect(exportResponse.status()).toBe(200);
		expect(exportResponse.headers()['content-disposition']).toContain('attachment; filename="dofight-donnees.json"');
		const exported = await exportResponse.json();
		expect(exported.account).toEqual({ id: TEST_USER.id });
		expect(exported).toMatchObject({
			favorites: expect.any(Array),
			publications: expect.any(Array),
			guide_contributions: expect.any(Array),
			saved_filters: expect.any(Array)
		});
		await expectAccessible(page, '/compte connecté');

		// Pseudo déjà pris : refus explicite, sans modifier le profil.
		await page.getByLabel('Pseudo public').fill('yatomi');
		await page.getByRole('button', { name: 'Enregistrer le profil' }).click();
		await expect(page.getByRole('alert')).toHaveText('Ce pseudo est déjà pris. Choisis-en un autre.');
		await expect(page.getByLabel('Pseudo public')).toHaveValue(TEST_USER.displayName);
		await expect(page.getByText('Profil enregistré.')).toHaveCount(0);

		// Changer de pseudo : l'enregistrement passe par une mise à jour des colonnes autorisées.
		const renamedPseudo = 'Testeur E2E Renommé';
		await page.getByLabel('Pseudo public').fill(renamedPseudo);
		await page.getByRole('button', { name: 'Enregistrer le profil' }).click();
		await expect(page.getByText('Profil enregistré.')).toBeVisible();
		await page.reload();
		await expect(page.getByLabel('Pseudo public')).toHaveValue(renamedPseudo);
		await page.getByLabel('Pseudo public').fill(TEST_USER.displayName);
		await page.getByRole('button', { name: 'Enregistrer le profil' }).click();
		await expect(page.getByText('Profil enregistré.')).toBeVisible();
		await page.reload();
		await expect(page.getByLabel('Pseudo public')).toHaveValue(TEST_USER.displayName);

		// Notifications de suivi : deux non lues au départ, tout marquer comme lu.
		await expect(page.locator('.notification-item')).toHaveCount(2);
		await expect(page.locator('.notification-item.unread')).toHaveCount(2);
		await expect(page.locator('.notification-badge')).toHaveText('2');
		await expect(page.locator('.notifications-list')).toContainText('a publié un nouveau combat');
		await expect(page.locator('.notifications-list .author-avatar img').first()).toBeVisible();
		await expect(page.locator('.notifications-list .author-avatar img').first()).toHaveAttribute('src', /\/avatar-yatomi\.png$/);
		await expect(page.locator('.notifications-list')).toContainText('Données modifiées : tours, vidéo');
		await page.getByRole('button', { name: 'Tout marquer comme lu' }).click();
		await expect(page.getByText('Toutes les notifications sont marquées comme lues.')).toBeVisible();
		await expect(page.locator('.notification-item.unread')).toHaveCount(0);
		await expect(page.locator('.notification-badge')).toHaveCount(0);
		expect(mock.state.notifications.every((notification) => notification.read_at !== null)).toBe(true);

		// Personnalisation du profil public : bio et lien.
		const bio = 'Joueur de test passionné de donjons.';
		await page.locator('textarea[name="bio"]').fill(bio);
		await page.getByRole('button', { name: 'Ajouter un lien' }).click();
		await page.locator('input[name="linkLabel"]').fill('Chaîne');
		await page.locator('input[name="linkUrl"]').fill('https://exemple.test/chaine');
		await page.getByRole('button', { name: 'Enregistrer le profil' }).click();
		await expect(page.getByText('Profil enregistré.')).toBeVisible();
		await expect(page.getByRole('link', { name: 'Voir mon profil public' })).toBeVisible();
		await page.getByRole('link', { name: 'Voir mon profil public' }).click();
		await expect(page).toHaveURL(`${APP_URL}/auteurs/${TEST_USER.id}`);
		await expect(page.locator('.profile-bio')).toHaveText(bio);
		await expect(page.locator('.profile-links a')).toHaveAttribute('href', 'https://exemple.test/chaine');
		await expect(page.locator('.author-hero .author-avatar img')).toBeVisible();
		await expect(page.locator('.author-hero .author-avatar img')).toHaveAttribute('src', /\/avatar-test\.png$/);

		// Suivre un auteur depuis son profil, le retrouver dans le compte, puis ne plus le suivre.
		await page.goto(`${APP_URL}/auteurs/${PUBLIC_AUTHOR_ID}`);
		await expect(page.locator('.profile-bio')).toContainText('Passionné de combats partagés.');
		await expect(page.locator('.profile-links a')).toHaveAttribute('href', 'https://exemple.test/yatomi');
		await page.getByRole('button', { name: 'Suivre cet auteur' }).click();
		await expect(page.getByText('Tu suis maintenant cet auteur.')).toBeVisible();
		await expect(page.getByRole('button', { name: 'Ne plus suivre' })).toBeVisible();
		await expect(page.locator('.author-copy')).toContainText('1 abonné');
		expect(mock.state.follows).toEqual([expect.objectContaining({ follower_id: TEST_USER.id, author_id: PUBLIC_AUTHOR_ID })]);
		await page.goto(`${APP_URL}/compte`);
		const followedPanel = page.locator('section.panel', { has: page.getByRole('heading', { name: /Auteurs suivis/ }) });
		await expect(followedPanel).toContainText('Yatomi');
		await expect(followedPanel.locator('.author-avatar img')).toBeVisible();
		await expect(followedPanel.locator('.author-avatar img')).toHaveAttribute('src', /\/avatar-yatomi\.png$/);
		await followedPanel.getByRole('button', { name: 'Ne plus suivre' }).click();
		await expect(page.getByText('Auteur retiré de tes suivis.')).toBeVisible();
		await expect(page.getByText('Tu ne suis encore aucun auteur.')).toBeVisible();
		expect(mock.state.follows).toHaveLength(0);
		await expectAccessible(page, '/compte connecté après profil et suivi');

		// Conseil communautaire sur une page donjon : ajout puis suppression de sa propre contribution.
		await page.goto(`${APP_URL}/donjons/grange-du-tournesol`);
		await expect(page.getByRole('heading', { level: 2, name: 'Conseils des joueurs' })).toBeVisible();
		await page.getByLabel('Titre du conseil').fill('Conseil E2E');
		await page.getByLabel('Conseil', { exact: true }).fill('Vérifie le stuff et les résistances avant de lancer le combat.');
		await page.getByRole('button', { name: 'Publier le conseil' }).click();
		await expect(page.getByText('Conseil publié.')).toBeVisible();
		await expect(page.locator('.guide-section')).toContainText('Conseil E2E');
		const ownGuideAvatar = page.locator('.guide-section li.guide-entry', { hasText: 'Conseil E2E' }).locator('.author-avatar img');
		await expect(ownGuideAvatar).toBeVisible();
		await expect(ownGuideAvatar).toHaveAttribute('src', /\/avatar-test\.png$/);
		await expectAccessible(page, '/donjons/:id connecté');
		const ownGuide = page.locator('.guide-section li.guide-entry', { hasText: 'Conseil E2E' });
		await ownGuide.getByRole('button', { name: /Supprimer/ }).click();
		await expect(page.getByText('Contribution supprimée.')).toBeVisible();
		await expect(page.locator('.guide-section')).not.toContainText('Conseil E2E');
		expect(mock.state.guideEntries.some((entry) => entry.title === 'Conseil E2E')).toBe(false);

		// Contribution retrouvée et supprimée depuis la vue centralisée du compte.
		await page.getByLabel('Titre du conseil').fill('Conseil compte E2E');
		await page.getByLabel('Conseil', { exact: true }).fill('Un conseil retrouvé depuis la liste de mes contributions.');
		await page.getByRole('button', { name: 'Publier le conseil' }).click();
		await expect(page.getByText('Conseil publié.')).toBeVisible();
		await page.goto(`${APP_URL}/compte`);
		const guideContributionsPanel = page.locator('section.panel', { has: page.getByRole('heading', { name: /Mes contributions aux guides/ }) });
		await expect(guideContributionsPanel).toContainText('Conseil compte E2E');
		await expect(guideContributionsPanel.getByRole('link', { name: 'grange-du-tournesol' })).toHaveAttribute('href', '/donjons/grange-du-tournesol');
		await guideContributionsPanel.getByRole('button', { name: 'Supprimer Conseil compte E2E' }).click();
		await expect(page.getByText('Contribution supprimée.')).toBeVisible();
		await expect(guideContributionsPanel).not.toContainText('Conseil compte E2E');
		expect(mock.state.guideEntries.some((entry) => entry.title === 'Conseil compte E2E')).toBe(false);

		// Filtre réutilisable : créer, appliquer en un clic, puis supprimer.
		await page.goto(`${APP_URL}/combats`);
		await expect(page.getByRole('heading', { name: /Mes filtres enregistrés/ })).toBeVisible();
		const versionSelect = page.locator('.filter-version select');
		await expect(versionSelect.locator('option')).toHaveText(['Toutes', '3.8.4.9', '3.8.3.6']);
		await versionSelect.selectOption('3.8.4.9');
		await expect(page).toHaveURL(/version=3\.8\.4\.9/);
		await page.getByRole('button', { name: 'Crâ', exact: true }).click();
		await expect(page).toHaveURL(/member=Cr%C3%A2/);
		await page.getByLabel('Tours maximum').fill('10');
		await expect(page).toHaveURL(/tours_max=10/);
		await page.getByLabel('Trier par').selectOption('niveau-min-desc');
		await expect(page).toHaveURL(/tri=niveau-min-desc/);
		await page.getByLabel('Nom du filtre').fill('Crâ rapide');
		await page.getByRole('button', { name: 'Enregistrer ce filtre' }).click();
		await expect(page.getByText('Filtre enregistré.')).toBeVisible();
		const savedFilterSelect = page.getByRole('combobox', { name: 'Filtre enregistré', exact: true });
		await expect(savedFilterSelect).toBeVisible();
		await expect(savedFilterSelect.locator('option:checked')).toHaveText('Crâ rapide');
		await expect(savedFilterSelect.locator('option[title]')).toHaveAttribute('title', /Classes : Crâ/);
		await expect(savedFilterSelect.locator('option[title]')).toHaveAttribute('title', /≤ 10 tours/);
		await expect(savedFilterSelect.locator('option[title]')).toHaveAttribute('title', /Version du jeu : 3\.8\.4\.9/);
		expect(mock.state.savedFilters).toEqual([
			expect.objectContaining({
				user_id: TEST_USER.id,
				name: 'Crâ rapide',
				query: 'member=Cr%C3%A2&version=3.8.4.9&tours_max=10&tri=niveau-min-desc'
			})
		]);
		await expectAccessible(page, '/combats connecté');
		const savedFilterGeometry = await page.locator('.filter-panel').evaluate((panel) => {
			const saved = panel.querySelector('.saved-filters')!.getBoundingClientRect();
			const sort = panel.querySelector('.filter-sort-add')!.getBoundingClientRect();
			const bounds = panel.getBoundingClientRect();
			return {
				savedLeft: saved.left,
				savedRight: saved.right,
				sortRight: sort.right,
				savedTop: saved.top,
				sortBottom: sort.bottom,
				boundsRight: bounds.right,
				overflow: panel.scrollWidth - panel.clientWidth
			};
		});
		expect(savedFilterGeometry.savedLeft).toBeGreaterThanOrEqual(savedFilterGeometry.sortRight - 1);
		expect(savedFilterGeometry.savedTop).toBeLessThan(savedFilterGeometry.sortBottom);
		expect(savedFilterGeometry.savedRight).toBeLessThanOrEqual(savedFilterGeometry.boundsRight + 1);
		expect(savedFilterGeometry.overflow).toBeLessThanOrEqual(1);
		const desktopViewport = page.viewportSize();
		await page.setViewportSize({ width: 390, height: 844 });
		const mobileSavedFilterLayout = await page.locator('.filter-panel').evaluate((panel) => {
			const saved = panel.querySelector('.saved-filters')!.getBoundingClientRect();
			const bounds = panel.getBoundingClientRect();
			return {
				savedLeft: saved.left,
				savedRight: saved.right,
				boundsLeft: bounds.left,
				boundsRight: bounds.right,
				panelOverflow: panel.scrollWidth - panel.clientWidth,
				pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
			};
		});
		expect(mobileSavedFilterLayout.savedLeft).toBeGreaterThanOrEqual(mobileSavedFilterLayout.boundsLeft - 1);
		expect(mobileSavedFilterLayout.savedRight).toBeLessThanOrEqual(mobileSavedFilterLayout.boundsRight + 1);
		expect(mobileSavedFilterLayout.panelOverflow).toBeLessThanOrEqual(1);
		expect(mobileSavedFilterLayout.pageOverflow).toBeLessThanOrEqual(1);
		await page.setViewportSize(desktopViewport ?? { width: 1280, height: 720 });

		// Deux filtres aux mêmes critères restent sélectionnables et supprimables séparément.
		await page.getByLabel('Nom du filtre').fill('Crâ rapide bis');
		await page.getByRole('button', { name: 'Enregistrer ce filtre' }).click();
		await expect.poll(() => mock.state.savedFilters.length).toBe(2);
		await expect(savedFilterSelect.locator('option')).toHaveCount(3);
		await savedFilterSelect.selectOption({ label: 'Crâ rapide' });
		await expect(savedFilterSelect.locator('option:checked')).toHaveText('Crâ rapide');
		const deleteSavedFilter = page.getByRole('button', { name: 'Supprimer le filtre enregistré Crâ rapide' });
		await expect(deleteSavedFilter).toBeVisible();
		await expect(deleteSavedFilter).toHaveText('Supprimer');
		await expect(page.locator('.saved-filters').getByRole('button', { name: 'Retirer le filtre Crâ rapide' })).toHaveCount(0);
		await savedFilterSelect.selectOption({ label: 'Crâ rapide bis' });
		await expect(savedFilterSelect.locator('option:checked')).toHaveText('Crâ rapide bis');
		await expect(page.getByRole('button', { name: 'Supprimer le filtre enregistré Crâ rapide bis' })).toBeVisible();

		await page.getByRole('button', { name: 'Réinitialiser' }).click();
		await expect(page).toHaveURL(`${APP_URL}/combats`);
		await expect(savedFilterSelect).toHaveValue('');
		await expect(page.locator('.saved-filter-delete')).toHaveCount(0);
		await savedFilterSelect.selectOption({ label: 'Crâ rapide' });
		await expect(page).toHaveURL(/member=Cr%C3%A2&version=3\.8\.4\.9&tours_max=10&tri=niveau-min-desc/);
		await expect(page.locator('.result-count')).toContainText('1 combat');
		await expect(page.getByRole('link', { name: /Grange du Tournesol Affamé/ })).toBeVisible();
		await expect(savedFilterSelect.locator('option:checked')).toHaveText('Crâ rapide');
		await page.getByRole('button', { name: 'Supprimer le filtre enregistré Crâ rapide' }).click();
		await expect(page.getByText('Filtre supprimé.')).toBeVisible();
		await expect(savedFilterSelect.locator('option')).toHaveCount(2);
		await expect(savedFilterSelect.locator('option:checked')).toHaveText('Crâ rapide bis');
		await page.getByRole('button', { name: 'Supprimer le filtre enregistré Crâ rapide bis' }).click();
		await expect(page.locator('.saved-filters')).toContainText('Aucun filtre enregistré');
		await expect(page.locator('.saved-filters')).not.toContainText(/Crâ rapide/);
		expect(mock.state.savedFilters).toHaveLength(0);

		// Proposition de timecode par un contributeur non-auteur : en attente puis retirée.
		await page.goto(`${APP_URL}/combats/${PUBLIC_FIGHT_GRANGE_ID}`);
		await expect(page.getByRole('heading', { level: 2, name: 'Timecodes' })).toBeVisible();
		await expect(page.locator('.timestamps-section .timestamp-cross')).toHaveCount(0);
		await expect(page.locator('.timestamps-section').getByRole('button', { name: 'Supprimer', exact: true })).toHaveCount(0);
		await expect(page.locator('.timestamps-section')).not.toContainText(/temps fort/i);
		const proposalForm = page.locator('.timestamp-form');
		await expect(page.getByRole('button', { name: 'Ajouter un timecode' })).toHaveCount(0);
		await proposalForm.getByLabel('Titre').fill('Tours de jeu');
		await proposalForm.getByLabel('Libellé').fill('Tour 3');
		await proposalForm.getByLabel('Timecode').fill('1:05');
		await page.getByRole('button', { name: 'Proposer un timecode' }).click();
		await expect(page.getByText('Proposition envoyée. L’auteur du combat doit la valider.')).toBeVisible();
		await expect(proposalForm.getByLabel('Titre')).toHaveValue('Tours de jeu');
		await expect(page.locator('.timestamps-section')).not.toContainText('Regroupe les timecodes');
		await expect(page.locator('.timestamps-section')).not.toContainText('devient cliquable');
		const contributorPending = page.locator('.timestamp-pending');
		await expect(contributorPending).toContainText('Tes propositions en attente');
		await expect(contributorPending).toContainText('Tours de jeu · Tour 3');
		await expect(contributorPending.locator('.timestamp-contributor')).toContainText(TEST_USER.displayName);
		await expect(contributorPending.locator('.timestamp-contributor .author-avatar img')).toBeVisible();
		await expect(contributorPending.locator('.timestamp-contributor .author-avatar img')).toHaveAttribute('src', /\/avatar-test\.png$/);
		await expect(contributorPending.getByRole('button', { name: 'Valider' })).toHaveCount(0);
		await expect(contributorPending.locator('.timestamp-cross')).toHaveCount(0);
		await expect(page.locator('.timestamp-groups')).not.toContainText('Tour 3');
		await expect(page.locator('.timestamps-section')).not.toContainText(/\d{2}\/\d{2}\/\d{4}/);
		expect(mock.state.timestamps).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					fight_id: PUBLIC_FIGHT_GRANGE_ID,
					author_id: TEST_USER.id,
					title: 'Tours de jeu',
					label: 'Tour 3',
					seconds: 65,
					status: 'pending'
				})
			])
		);
		const contributorOwnPending = mock.state.timestamps.find((entry) => entry.fight_id === PUBLIC_FIGHT_GRANGE_ID && entry.author_id === TEST_USER.id && entry.label === 'Tour 3');
		expect(contributorOwnPending).toBeDefined();
		const forbiddenApproval = await page.request.post(`${APP_URL}/combats/${PUBLIC_FIGHT_GRANGE_ID}?/approveTimestamp`, {
			form: { id: contributorOwnPending!.id },
			headers: { origin: APP_URL }
		});
		expect(forbiddenApproval.status()).toBe(403);
		expect(mock.state.timestamps.find((entry) => entry.id === contributorOwnPending!.id)?.status).toBe('pending');
		mock.state.timestamps.push({
			id: '77777777-7777-4777-8777-777777777779',
			fight_id: PUBLIC_FIGHT_GRANGE_ID,
			author_id: PUBLIC_AUTHOR_ID,
			title: 'Phase du boss',
			label: 'Phase 2',
			seconds: 200,
			status: 'pending',
			approved_at: null,
			approved_by: null,
			created_at: '2026-01-04T10:00:00.000Z'
		});
		await page.reload();
		await expect(page.locator('.timestamp-pending')).toContainText('Tour 3');
		await expect(page.locator('.timestamp-pending')).not.toContainText('Phase 2');
		mock.state.timestamps = mock.state.timestamps.filter((entry) => entry.id !== '77777777-7777-4777-8777-777777777779');
		await contributorPending.getByRole('button', { name: 'Retirer' }).click();
		await expect(page.getByText('Proposition retirée.')).toBeVisible();
		await expect(page.locator('.timestamp-pending')).toHaveCount(0);

		await page.goto(`${APP_URL}/compte`);
		// Un brouillon dont le donjon ne se charge pas reste intact dans le stockage local.
		const blockedDraft = JSON.stringify({
			encounterId: 'grange-du-tournesol',
			description: 'Brouillon bloqué E2E',
			turns: 11,
			hours: 0,
			minutes: 6,
			seconds: 0,
			videoUrl: '',
			gameVersion: '3.8.4.9',
			slots: [{ classId: 'cra', level: '200', stuff: '' }],
			achievements: ['succes-tournesol']
		});
		const key = 'dofight-draft:v2:' + TEST_USER.id;
		await page.evaluate(({ key, raw }) => localStorage.setItem(key, JSON.stringify({ payload: raw, expires: Date.now() + 60000 })), { key, raw: blockedDraft });
		await page.route('**/api/dungeons/grange-du-tournesol', (route) => route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }));
		await page.getByRole('link', { name: 'Publier un combat' }).click();
		await expect(page).toHaveURL(`${APP_URL}/publier`);
		await expect(page.getByText('Ton ancien brouillon a été restauré. Choisis un combat du catalogue.')).toBeVisible();
		await expect(page.locator('textarea[name="description"]')).toHaveValue('Brouillon bloqué E2E');
		expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).payload, key)).toBe(blockedDraft);
		await page.unroute('**/api/dungeons/grange-du-tournesol');
		await page.evaluate((key) => localStorage.removeItem(key), key);
		await page.reload();
		await expect(page).toHaveURL(`${APP_URL}/publier`);
		await expectAccessible(page, '/publier connecté');
		await page.getByRole('combobox', { name: /Rechercher un donjon/ }).fill('Grange');
		const option = page.getByRole('option', { name: /Grange du Tournesol Affamé/ });
		await expect(option).toBeVisible();
		await option.click();
		await expect(page.locator('.selected-encounter')).toContainText('Grange du Tournesol Affamé');
		await page.getByRole('button', { name: 'Ajouter Iop' }).click();
		const versionInput = page.getByLabel(/Version du jeu/);
		await expect(versionInput).toHaveValue('3.8.4.9');
		await expect(versionInput).toHaveAttribute('required', '');
		await expect(versionInput).toHaveAttribute('maxlength', '30');
		const levelInput = page.locator('input[name="level"]');
		await expect(levelInput).toHaveAttribute('min', '1');
		await expect(levelInput).toHaveAttribute('max', '200');
		await expect(levelInput).toHaveAttribute('step', '1');
		await expect(levelInput).toHaveValue('200');
		await levelInput.fill('0');
		await expect(levelInput).toHaveValue('1');
		await levelInput.fill('');
		await expect(levelInput).toHaveValue('');
		await expect(page.locator('.level-error')).toHaveText('Entre 1 et 200');
		await levelInput.evaluate((element: HTMLInputElement) => element.blur());
		await expect(levelInput).toHaveValue('');
		await expect(levelInput).toHaveAttribute('aria-describedby', /level-error-/);
		await levelInput.fill('0201');
		await expect(levelInput).toHaveValue('200');
		await levelInput.fill('0005');
		await expect(levelInput).toHaveValue('5');
		await levelInput.fill('201');
		await expect(levelInput).toHaveValue('200');
		await levelInput.fill('250');
		await expect(levelInput).toHaveValue('200');
		await levelInput.fill('45');
		await expect(levelInput).toHaveValue('45');
		await levelInput.fill('200');
		await expect(levelInput).toHaveValue('200');
		await page.getByRole('checkbox', { name: 'Jardinier aguerri' }).check();
		const videoUrl = 'https://exemple.test/e2e-combat.mp4';
		const initialDescription = 'Combat **E2E** publié depuis le navigateur. Rendez-vous à [1:30](1:30).\n\n## Étape 2\n\n| Classe | Niveau |\n| --- | --- |\n| Iop | 200 |';
		await expect(page.locator('main')).not.toContainText('Markdown accepté');
		await expect(page.locator('#description-help')).toHaveCount(0);
		await page.getByLabel(/Lien de la vidéo/).fill(videoUrl);
		await page.getByLabel(/Description/).fill(initialDescription);
		await expect(page.locator('.description-preview strong')).toHaveText('E2E');
		await expect(page.locator('.description-preview .md-h2')).toHaveText('Étape 2');
		await expect(page.locator('.description-preview .markdown-table-wrap')).toContainText('Iop');
		await expect(page.locator('.screenshot-help')).toContainText(/Une capture de la fenêtre de fin de combat est très recommandée/);
		await page.locator('input[name="screenshots"]').setInputFiles([
			{ name: 'fin-combat.png', mimeType: 'image/png', buffer: LARGE_SCREENSHOT_PNG },
			{ name: 'stuff.png', mimeType: 'image/png', buffer: TINY_PNG }
		]);
		await expect(page.locator('.screenshot-edit-item')).toHaveCount(2);
		await expect(page.locator('.screenshot-edit-item').nth(0).locator('.screenshot-size')).toContainText('WebP après optimisation');
		// Un fichier refusé ne doit pas faire perdre les captures déjà sélectionnées.
		await page.locator('input[name="screenshots"]').setInputFiles({ name: 'note.txt', mimeType: 'text/plain', buffer: Buffer.from('pas une image') });
		await expect(page.locator('.screenshot-message')).toContainText('Formats acceptés');
		await expect(page.locator('.screenshot-edit-item')).toHaveCount(2);
		const screenshotRows = page.locator('.screenshot-edit-item');
		await screenshotRows.nth(0).locator('.screenshot-caption').fill('Composition finale');
		await screenshotRows.nth(1).locator('.screenshot-caption').fill('Stuff');
		await screenshotRows.nth(0).getByRole('checkbox', { name: 'Écran de fin de combat' }).check();
		// Organiser l’ordre : Stuff passe avant l’écran de fin.
		await screenshotRows.nth(1).locator('.screenshot-move-up').click();
		await expect(screenshotRows.nth(0).locator('.screenshot-caption')).toHaveValue('Stuff');
		await expect(screenshotRows.nth(1).locator('.screenshot-caption')).toHaveValue('Composition finale');
		await expect(screenshotRows.nth(1).getByRole('checkbox', { name: 'Écran de fin de combat' })).toBeChecked();
		const publishButton = page.getByRole('button', { name: 'Publier le combat' });
		await expect(publishButton).toBeEnabled();
		await versionInput.fill('');
		await expect(publishButton).toBeDisabled();
		await versionInput.fill('3.8.4.9');
		await expect(publishButton).toBeEnabled();
		const descriptionBefore = await page.locator('textarea[name="description"]').inputValue();
		await page.route(APP_URL + '/publier', (route) => route.fulfill({ status: 413, body: 'Payload Too Large' }), { times: 1 });
		await publishButton.click();
		await expect(page.getByText(/trop volumineux/i)).toBeVisible();
		await expect(page.locator('textarea[name="description"]')).toHaveValue(descriptionBefore);
		await expect(screenshotRows).toHaveCount(2);
		const retry = page.getByRole('button', { name: 'Réessayer l’enregistrement' });
		mock.state.quota = true;
		await retry.click();
		await expect(page.getByText(/Capture 1 non envoyée.*Quota/)).toBeVisible();
		await expect(screenshotRows).toHaveCount(2);
		expect(mock.state.publicationCount ?? 0).toBe(0);
		mock.state.quota = false;
		await retry.evaluate((button: HTMLButtonElement) => {
			button.click();
			button.click();
		});

		await expect(page).toHaveURL(`${APP_URL}/combats/${TEST_FIGHT_ID}`);
		await expect(page.getByRole('heading', { level: 1, name: 'Grange du Tournesol Affamé' })).toBeVisible();
		expect(mock.state.publicationCount).toBe(1);
		// Le brouillon local est effacé après une publication réussie.
		expect(await page.evaluate((key) => localStorage.getItem(key), key)).toBeNull();
		await page.goto(`${APP_URL}/publier`);
		await expect(page.getByRole('combobox', { name: /Rechercher un donjon/ })).toHaveValue('');
		await expect(page.locator('textarea[name="description"]')).toHaveValue('');
		await page.goto(`${APP_URL}/combats/${TEST_FIGHT_ID}`);
		await expect(page.getByRole('heading', { level: 1, name: 'Grange du Tournesol Affamé' })).toBeVisible();
		await expect(page.locator('.detail-heading .fight-version')).toHaveText('Version 3.8.4.9');
		await expect(page.locator('.markdown-body strong')).toHaveText('E2E');
		await expect(page.locator('.markdown-body')).toContainText('Combat E2E publié depuis le navigateur.');
		await expect(page.locator('.markdown-body .md-h2')).toHaveText('Étape 2');
		await expect(page.locator('.markdown-body .markdown-table-wrap')).toContainText('Iop');
		await expect(page.locator('.markdown-body .timestamp-link')).toHaveText('1:30');
		await expect(page.locator('.screenshot-card')).toHaveCount(2);
		await expect(page.locator('.screenshot-card').nth(0).locator('figcaption')).toContainText('Stuff');
		await expect(page.locator('.screenshot-card').nth(0).locator('figcaption')).not.toContainText('Écran de fin de combat');
		await expect(page.locator('.screenshot-card').nth(1).locator('figcaption')).toContainText('Écran de fin de combat');
		await expect(page.locator('.screenshot-card').nth(1).locator('figcaption')).toContainText('Composition finale');
		await expect
			.poll(() =>
				page
					.locator('.screenshot-card')
					.nth(0)
					.locator('img')
					.evaluate((img: HTMLImageElement) => img.naturalWidth)
			)
			.toBeGreaterThan(0);
		expect(mock.state.fight).toMatchObject({
			id: TEST_FIGHT_ID,
			encounter_id: 'grange-du-tournesol',
			turns: 8,
			duration_seconds: 300,
			video_url: videoUrl,
			description: initialDescription,
			game_version: '3.8.4.9',
			participants: [{ position: 1, class_id: 'iop', level: 200, stuff: null }],
			achievement_ids: ['succes-tournesol']
		});
		const publishedShots = mock.state.screenshots.filter((shot) => shot.fight_id === TEST_FIGHT_ID);
		expect(publishedShots).toHaveLength(2);
		expect(publishedShots[0]).toMatchObject({ kind: 'autre', caption: 'Stuff', position: 0 });
		expect(publishedShots[1]).toMatchObject({ kind: 'fin_combat', caption: 'Composition finale', position: 1 });
		expect(publishedShots[1]?.storage_path).toMatch(/\.webp$/);

		// Favori et compteur.
		await page.getByRole('button', { name: /Ajouter aux favoris/ }).click();
		await expect(page.getByText('Combat ajouté à tes favoris.')).toBeVisible();
		await expect(page.getByRole('button', { name: /Retirer des favoris/ })).toBeVisible();
		await expect(page.locator('.favorite-count')).toHaveText('1 favori');
		expect(mock.state.favorites).toEqual(expect.arrayContaining([{ user_id: TEST_USER.id, fight_id: TEST_FIGHT_ID, created_at: expect.any(String) }]));

		// Export complet avec profil, publication, participants, succès, captures et favori.
		const populatedExportResponse = await page.request.get(`${APP_URL}/compte/export`);
		expect(populatedExportResponse.status()).toBe(200);
		const populatedExport = await populatedExportResponse.json();
		expect(populatedExport.profile).toMatchObject({ display_name: TEST_USER.displayName });
		expect(populatedExport.profile.avatar_url).toMatch(/\/avatar-test\.png$/);
		expect(populatedExport.publications).toHaveLength(1);
		expect(populatedExport.publications[0]).toMatchObject({
			id: TEST_FIGHT_ID,
			game_version: '3.8.4.9',
			achievements: ['succes-tournesol'],
			participants: [expect.objectContaining({ class_id: 'iop', level: 200 })],
			screenshots: expect.arrayContaining([expect.objectContaining({ kind: 'autre', position: 0, storage_path: expect.any(String) })])
		});
		expect(populatedExport.publications[0].screenshots).toHaveLength(2);
		expect(populatedExport.favorites).toEqual([expect.objectContaining({ fight_id: TEST_FIGHT_ID })]);

		// Timecode de l'auteur : publié immédiatement.
		const timestampForm = page.locator('.timestamp-form');
		await timestampForm.getByLabel('Titre').fill('Tours de jeu');
		await timestampForm.getByLabel('Libellé').fill('Tour 1');
		await timestampForm.getByLabel('Timecode').fill('1:30');
		await page.getByRole('button', { name: 'Ajouter un timecode' }).click();
		await expect(page.getByText('Timecode ajouté.')).toBeVisible();
		await expect(timestampForm.getByLabel('Titre')).toHaveValue('Tours de jeu');
		await expect(page.locator('.timestamps-section')).not.toContainText('Les timecodes que tu ajoutes');
		await expect(page.locator('.timestamps-section')).not.toContainText('Regroupe les timecodes');
		await expect(page.locator('.timestamps-section')).not.toContainText('devient cliquable');
		await timestampForm.getByLabel('Titre').fill('Titre à corriger');
		await timestampForm.getByLabel('Libellé').fill('Test');
		await timestampForm.getByLabel('Timecode').fill('pas-un-timecode');
		await page.getByRole('button', { name: 'Ajouter un timecode' }).click();
		await expect(page.getByText(/Timecode invalide/)).toBeVisible();
		await expect(timestampForm.getByLabel('Titre')).toHaveValue('Titre à corriger');
		const playTurnsGroup = page.locator('.timestamp-group', {
			has: page.getByRole('heading', { level: 3, name: 'Tours de jeu' })
		});
		await expect(playTurnsGroup.locator('.timestamp-button')).toContainText('1:30');
		await expect(playTurnsGroup.locator('.timestamp-button')).toContainText('Tour 1');
		const authorDeleteTour1 = playTurnsGroup.getByRole('button', { name: /Supprimer le timecode/ });
		await expect(authorDeleteTour1).toHaveText('×');
		const deleteTour1Box = await authorDeleteTour1.boundingBox();
		expect(deleteTour1Box!.width).toBeLessThanOrEqual(36);
		expect(deleteTour1Box!.height).toBeLessThanOrEqual(36);
		await expect(page.locator('.timestamps-section').getByRole('button', { name: 'Supprimer', exact: true })).toHaveCount(0);
		await expect(page.locator('.timestamps-section')).not.toContainText(/temps fort/i);
		await expect(page.locator('.timestamps-section')).not.toContainText(/\d{2}\/\d{2}\/\d{4}/);
		expect(mock.state.timestamps).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					fight_id: TEST_FIGHT_ID,
					author_id: TEST_USER.id,
					title: 'Tours de jeu',
					label: 'Tour 1',
					seconds: 90,
					status: 'approved'
				})
			])
		);

		// Propositions de contributeurs : l'auteur du combat les valide ou les refuse.
		mock.state.timestamps.push(
			{
				id: '77777777-7777-4777-8777-777777777771',
				fight_id: TEST_FIGHT_ID,
				author_id: PUBLIC_AUTHOR_ID,
				title: 'Phase du boss',
				label: 'Phase 1',
				seconds: 150,
				status: 'pending',
				approved_at: null,
				approved_by: null,
				created_at: '2026-01-02T10:00:00.000Z'
			},
			{
				id: '77777777-7777-4777-8777-777777777772',
				fight_id: TEST_FIGHT_ID,
				author_id: PUBLIC_AUTHOR_ID,
				title: 'Phase du boss',
				label: 'Phase 2',
				seconds: 210,
				status: 'pending',
				approved_at: null,
				approved_by: null,
				created_at: '2026-01-03T10:00:00.000Z'
			}
		);
		await page.reload();
		await expect(timestampForm.getByLabel('Titre')).toHaveValue('Tours de jeu');
		const pendingBox = page.locator('.timestamp-pending');
		await expect(pendingBox).toContainText('Propositions à valider (2)');
		await expect(pendingBox).toContainText('Phase du boss · Phase 1');
		const pendingGeometry = await pendingBox.locator('.timestamp-item').evaluateAll((items) =>
			items.map((item) => {
				const rect = item.getBoundingClientRect();
				return { left: rect.left, right: rect.right, top: rect.top };
			})
		);
		expect(pendingGeometry).toHaveLength(2);
		expect(Math.abs(pendingGeometry[0].top - pendingGeometry[1].top)).toBeLessThanOrEqual(1);
		expect(pendingGeometry[1].left).toBeGreaterThan(pendingGeometry[0].right - 1);
		await expect(pendingBox.locator('.timestamp-contributor').first()).toContainText('Yatomi');
		await expect(pendingBox.locator('.timestamp-contributor .author-avatar img').first()).toBeVisible();
		await expect(pendingBox.locator('.timestamp-contributor .author-avatar img').first()).toHaveAttribute('src', /\/avatar-yatomi\.png$/);
		await expect(pendingBox).not.toContainText(/\d{2}\/\d{2}\/\d{4}/);
		await expect(page.locator('.timestamp-groups')).not.toContainText('Phase du boss');
		await expect(pendingBox.locator('.timestamp-cross')).toHaveCount(2);
		await expect(pendingBox.getByRole('button', { name: 'Refuser', exact: true })).toHaveCount(0);
		await pendingBox.locator('.timestamp-item', { hasText: 'Phase 1' }).getByRole('button', { name: 'Valider' }).click();
		await expect(page.getByText('Timecode validé.')).toBeVisible();
		const bossGroup = page.locator('.timestamp-group', {
			has: page.getByRole('heading', { level: 3, name: 'Phase du boss' })
		});
		await expect(bossGroup.locator('.timestamp-button')).toContainText('2:30');
		await expect(bossGroup.locator('.timestamp-button')).toContainText('Phase 1');
		const contributorMeta = bossGroup.locator('.timestamp-contributor');
		await expect(contributorMeta).toHaveText('par Yatomi');
		await expect(contributorMeta.locator('.author-avatar img')).toBeVisible();
		await expect(contributorMeta.locator('.author-avatar img')).toHaveAttribute('src', /\/avatar-yatomi\.png$/);
		await expect(bossGroup).not.toContainText(/\d{2}\/\d{2}\/\d{4}/);
		const contributorStyle = await contributorMeta.evaluate((element) => {
			const style = getComputedStyle(element);
			return { fontSize: Number.parseFloat(style.fontSize), fontWeight: Number(style.fontWeight) };
		});
		expect(contributorStyle.fontSize).toBeLessThanOrEqual(12);
		expect(contributorStyle.fontWeight).toBeLessThan(600);
		expect(mock.state.timestamps.find((entry) => entry.id === '77777777-7777-4777-8777-777777777771')).toMatchObject({
			status: 'approved',
			approved_by: TEST_USER.id
		});
		const refusePhase2 = page.locator('.timestamp-pending .timestamp-item', { hasText: 'Phase 2' }).getByRole('button', { name: /Refuser la proposition/ });
		await expect(refusePhase2).toHaveText('×');
		const refuseBox = await refusePhase2.boundingBox();
		expect(refuseBox!.width).toBeLessThanOrEqual(36);
		expect(refuseBox!.height).toBeLessThanOrEqual(36);
		await refusePhase2.click();
		await expect(page.getByText('Proposition refusée.')).toBeVisible();
		await expect(page.locator('.timestamp-pending')).toHaveCount(0);
		expect(mock.state.timestamps.some((entry) => entry.id === '77777777-7777-4777-8777-777777777772')).toBe(false);
		const deleteApprovedTour1 = page.locator('.timestamp-group', { has: page.getByRole('heading', { level: 3, name: 'Tours de jeu' }) }).getByRole('button', { name: /Supprimer le timecode/ });
		await expect(deleteApprovedTour1).toHaveText('×');
		await deleteApprovedTour1.click();
		await expect(page.getByText('Timecode supprimé.')).toBeVisible();
		await expect(page.locator('.timestamp-group', { has: page.getByRole('heading', { level: 3, name: 'Tours de jeu' }) })).toHaveCount(0);
		expect(mock.state.timestamps.some((entry) => entry.fight_id === TEST_FIGHT_ID && entry.label === 'Tour 1')).toBe(false);

		// Signalement avec plusieurs motifs.
		await page.locator('.report-panel summary').click();
		await page.getByRole('checkbox', { name: /Erreur dans les données/ }).check();
		await page.getByRole('checkbox', { name: /Contenu inapproprié/ }).check();
		await page.getByLabel(/Message \(facultatif\)/).fill('Deux problèmes à vérifier.');
		await page.getByRole('button', { name: 'Envoyer le signalement' }).click();
		await expect(page.getByText('Signalement envoyé. Merci, la modération va le vérifier.')).toBeVisible();
		expect(mock.state.reports[0]).toMatchObject({
			target_type: 'fight',
			target_id: TEST_FIGHT_ID,
			fight_id: TEST_FIGHT_ID,
			reporter_id: TEST_USER.id,
			reasons: ['erreur_donnees', 'contenu_inapproprie']
		});
		await expectAccessible(page, '/combats/:id après interactions');

		// Retrouver puis retirer le favori depuis le compte.
		await page.goto(`${APP_URL}/compte`);
		const favoritesPanel = page.locator('section.panel', { has: page.getByRole('heading', { name: /Mes favoris/ }) });
		await expect(favoritesPanel).toContainText('1 combat favori');
		await expect(favoritesPanel.locator('.fight-version')).toHaveText('Version 3.8.4.9');
		await expect(favoritesPanel.locator('.fight-badge').first()).toContainText('Plus rapide solo');
		await favoritesPanel.getByRole('button', { name: 'Retirer' }).click();
		await expect(page.getByText('Combat retiré de tes favoris.')).toBeVisible();
		await expect(page.getByText('0 combats favoris')).toBeVisible();
		expect(mock.state.favorites).toHaveLength(0);

		const publicationsPanel = page.locator('section.panel', {
			has: page.getByRole('heading', { level: 2, name: 'Modifier mes publications' })
		});
		await expect(publicationsPanel.getByText(/Grange du Tournesol Affamé/)).toBeVisible();
		await expect(publicationsPanel.locator('.fight-version')).toHaveText('Version 3.8.4.9');
		await expect(publicationsPanel.locator('.fight-badge').first()).toContainText('Plus rapide solo');
		await publicationsPanel.getByRole('link', { name: 'Modifier' }).click();
		await expect(page).toHaveURL(`${APP_URL}/compte/combats/${TEST_FIGHT_ID}`);
		await expect(page.locator('main .page-heading')).toHaveCount(0);
		await expect(page.getByLabel('Tours')).toHaveValue('8');
		await expect(page.getByLabel(/Version du jeu/)).toHaveValue('3.8.4.9');
		await expect(page.getByLabel(/Description/)).toHaveValue(initialDescription);
		await expect(page.getByRole('checkbox', { name: 'Jardinier aguerri' })).toBeChecked();
		await expect(page.locator('.screenshot-edit-item')).toHaveCount(2);
		await expect(page.locator('.screenshot-edit-item').nth(0).locator('.screenshot-caption')).toHaveValue('Stuff');
		await expect(page.locator('.screenshot-edit-item').nth(1).locator('.screenshot-caption')).toHaveValue('Composition finale');
		await expect(page.locator('.screenshot-edit-item').nth(1).getByRole('checkbox', { name: 'Écran de fin de combat' })).toBeChecked();
		await expectAccessible(page, '/compte/combats/:id');
		const editLevelInput = page.locator('input[name="level"]');
		await expect(editLevelInput).toHaveValue('200');
		await editLevelInput.fill('250');
		await expect(editLevelInput).toHaveValue('200');
		await editLevelInput.fill('0005');
		await expect(editLevelInput).toHaveValue('5');
		await editLevelInput.fill('200');
		await expect(editLevelInput).toHaveValue('200');

		await page.getByLabel('Tours').fill('11');
		await page.getByLabel(/Version du jeu/).fill('3.8.3.6');
		await expect(page.getByLabel(/Version du jeu/)).toHaveValue('3.8.3.6');
		const editedDescription = 'Description modifiée depuis le navigateur. **Important** : 1:30.';
		await page.getByLabel(/Description/).fill(editedDescription);
		// Réorganiser les captures existantes, en supprimer une, en ajouter une et transférer l’écran de fin.
		const editRows = page.locator('.screenshot-edit-item');
		await editRows.nth(1).locator('.screenshot-move-up').click();
		await expect(editRows.nth(0).locator('.screenshot-caption')).toHaveValue('Composition finale');
		await editRows.nth(1).locator('.screenshot-remove').click();
		await expect(editRows).toHaveCount(1);
		await page.locator('input[name="screenshots"]').setInputFiles({
			name: 'autre-vue.png',
			mimeType: 'image/png',
			buffer: TINY_PNG
		});
		await expect(editRows).toHaveCount(2);
		await editRows.nth(1).locator('.screenshot-caption').fill('Autre vue');
		await editRows.nth(1).locator('.screenshot-move-up').click();
		await expect(editRows.nth(0).locator('.screenshot-caption')).toHaveValue('Autre vue');
		await editRows.nth(0).getByRole('checkbox', { name: 'Écran de fin de combat' }).check();
		await expect(editRows.nth(0).getByRole('checkbox', { name: 'Écran de fin de combat' })).toBeChecked();
		await expect(editRows.nth(1).getByRole('checkbox', { name: 'Écran de fin de combat' })).not.toBeChecked();
		const saveButton = page.getByRole('button', { name: 'Enregistrer les modifications' });
		await expect(saveButton).toBeEnabled();
		await saveButton.click();

		await expect(page).toHaveURL(`${APP_URL}/compte`);
		await expect(page.getByText(/11 tours/)).toBeVisible();
		await expect(page.locator('section.panel', { has: page.getByRole('heading', { name: 'Modifier mes publications' }) }).locator('.fight-version')).toHaveText('Version 3.8.3.6');
		await page.goto(`${APP_URL}/combats/${TEST_FIGHT_ID}`);
		await expect(page.getByRole('heading', { level: 1, name: 'Grange du Tournesol Affamé' })).toBeVisible();
		await expect(page.locator('.detail-heading .fight-version')).toHaveText('Version 3.8.3.6');
		await expect(page.locator('dt:has-text("Nombre de tours") + dd')).toHaveText('11');
		await expect(page.locator('.markdown-body strong')).toHaveText('Important');
		await expect(page.locator('.markdown-body')).toContainText('Description modifiée depuis le navigateur.');
		await expect(page.locator('.markdown-body .timestamp-link')).toHaveText('1:30');
		await expect(page.locator('.screenshot-card')).toHaveCount(2);
		await expect(page.locator('.screenshot-card').nth(0).locator('figcaption')).toContainText('Autre vue');
		await expect(page.locator('.screenshot-card').nth(0).locator('figcaption')).toContainText('Écran de fin de combat');
		await expect(page.locator('.screenshot-card').nth(1).locator('figcaption')).toContainText('Composition finale');
		await expect(page.locator('.screenshot-card').nth(1).locator('figcaption')).not.toContainText('Écran de fin de combat');
		const editedShots = mock.state.screenshots.filter((shot) => shot.fight_id === TEST_FIGHT_ID).sort((left, right) => left.position - right.position);
		expect(editedShots).toHaveLength(2);
		expect(editedShots[0]).toMatchObject({ kind: 'fin_combat', caption: 'Autre vue', position: 0 });
		expect(editedShots[1]).toMatchObject({ kind: 'autre', caption: 'Composition finale', position: 1 });
		expect(mock.state.fight).toMatchObject({
			turns: 11,
			description: editedDescription,
			game_version: '3.8.3.6'
		});

		mock.state.timestamps.push({
			id: '77777777-7777-4777-8777-777777777773',
			fight_id: PUBLIC_FIGHT_GRANGE_ID,
			author_id: PUBLIC_AUTHOR_ID,
			title: 'Placement',
			label: 'Placement clé',
			seconds: 120,
			status: 'pending',
			approved_at: null,
			approved_by: null,
			created_at: '2026-01-05T10:00:00.000Z'
		});
		mock.state.admin = true;
		await page.goto(`${APP_URL}/combats/${PUBLIC_FIGHT_GRANGE_ID}`);
		await expect(page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', { name: 'Administration' })).toBeVisible();
		await expect(page.locator('.timestamp-groups .timestamp-cross')).toHaveCount(0);
		const adminPending = page.locator('.timestamp-pending');
		await expect(adminPending).toContainText('Propositions à valider (1)');
		await expect(adminPending.getByRole('button', { name: 'Valider' })).toBeVisible();
		await expect(adminPending.locator('.timestamp-cross')).toHaveCount(0);
		mock.state.timestamps = mock.state.timestamps.filter((entry) => entry.id !== '77777777-7777-4777-8777-777777777773');
		await page.goto(`${APP_URL}/administration`);
		await expect(page.getByRole('heading', { level: 1, name: 'Administration' })).toBeVisible();
		await expect(page.getByRole('tabpanel').locator('.fight-row').first().locator('.fight-version')).toHaveText('Version 3.8.3.6');
		await expectAccessible(page, '/administration');
		await page.getByRole('tab', { name: /Utilisateurs/ }).click();
		const ownUserRow = page.locator('article.admin-row', { hasText: TEST_USER.displayName });
		await expect(page.getByRole('tabpanel')).toContainText(TEST_USER.displayName);
		await expect(ownUserRow.locator('.author-avatar img')).toBeVisible();
		await expect(ownUserRow.locator('.author-avatar img')).toHaveAttribute('src', /\/avatar-test\.png$/);
		await expect(page.getByRole('tabpanel')).not.toContainText('E-mail indisponible');
		await expect(page.getByRole('tabpanel')).not.toContainText('@');
		const publicationsTab = page.getByRole('tab', { name: /Publications/ });
		const reportsTab = page.getByRole('tab', { name: /Signalements/ });
		await publicationsTab.focus();
		await page.keyboard.press('ArrowRight');
		await expect(reportsTab).toBeFocused();
		await expect(reportsTab).toHaveAttribute('aria-selected', 'true');
		await expect(page.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', 'admin-tab-reports');
		await expect(page.getByRole('tabpanel')).toContainText('Erreur dans les données');
		await expect(page.getByRole('tabpanel')).toContainText('Contenu inapproprié');
		await page.getByRole('tab', { name: /Soutenir/ }).click();
		await expect(page.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', 'admin-tab-support');
		await expect(page.getByRole('tabpanel')).toContainText('Cagnotte de test');
		await expect(page.getByRole('region', { name: 'Configuration Google AdSense' })).toContainText('Identifiant éditeur à renseigner');
		await expectAccessible(page, '/administration soutenir');
		await page.getByLabel('Type').selectOption('link');
		await page.getByLabel('Titre').fill('Cagnotte E2E');
		await page.getByLabel('Description').fill('Soutien de test.');
		await page.getByLabel('URL du lien').fill('https://exemple.test/cagnotte-e2e');
		await page.getByRole('button', { name: 'Enregistrer l’entrée' }).click();
		await expect(page.getByRole('tabpanel')).toContainText('Cagnotte E2E');
		expect(mock.state.supportEntries).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					kind: 'link',
					title: 'Cagnotte E2E',
					url: 'https://exemple.test/cagnotte-e2e',
					active: true
				})
			])
		);
		await page.getByLabel('Type').selectOption('ad');
		await page.getByLabel('Format publicitaire').selectOption('banner');
		await page.getByLabel('Titre').fill('Bannière E2E');
		await page.getByLabel('URL cible de la bannière').fill('https://partenaire.test/pub');
		await page.getByLabel('URL de l’image de la bannière').fill('https://tpc.googlesyndication.com/pub.png');
		await page.getByLabel('Ordre d’affichage').fill('5');
		await page.getByRole('button', { name: 'Enregistrer l’entrée' }).click();
		await expect(page.getByRole('tabpanel')).toContainText('Bannière E2E');
		expect(mock.state.supportEntries).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					kind: 'ad',
					title: 'Bannière E2E',
					url: 'https://partenaire.test/pub',
					image_url: 'https://tpc.googlesyndication.com/pub.png',
					sort_order: 5,
					active: true
				})
			])
		);
		await page.getByLabel('Type').selectOption('ad');
		await page.getByLabel('Format publicitaire').selectOption('adsense');
		await page.getByLabel('Titre').fill('AdSense E2E');
		await page.getByLabel('Identifiant éditeur AdSense').fill('ca-pub-1234567890123456');
		await page.getByLabel('Identifiant d’emplacement AdSense').fill('1234567890');
		await page.getByRole('button', { name: 'Enregistrer l’entrée' }).click();
		await expect(page.getByRole('tabpanel')).toContainText('AdSense E2E');
		expect(mock.state.supportEntries).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					kind: 'ad',
					title: 'AdSense E2E',
					url: null,
					image_url: null,
					embed_url: null,
					adsense_client: 'ca-pub-1234567890123456',
					adsense_slot: '1234567890',
					active: true
				})
			])
		);
		const supportRow = page.locator('article.admin-row', { hasText: 'Cagnotte E2E' });
		await expect(supportRow).toHaveCount(1);
		await supportRow.getByRole('button', { name: 'Modifier' }).click();
		await expect(page.getByLabel('Titre')).toBeFocused();
		await expect(page.getByLabel('Titre')).toHaveValue('Cagnotte E2E');
		await page.getByLabel('Entrée de soutien').selectOption({ label: 'Lien — Cagnotte E2E' });
		await page.getByLabel('Titre').fill('Cagnotte E2E modifiée');
		await page.getByRole('button', { name: 'Enregistrer l’entrée' }).click();
		await expect(page.getByRole('tabpanel')).toContainText('Cagnotte E2E modifiée');
		await expect.poll(() => mock.state.supportEntries.some((entry) => entry.title === 'Cagnotte E2E modifiée')).toBe(true);
		page.once('dialog', (dialog) => dialog.accept());
		await page.getByRole('button', { name: 'Supprimer cette entrée' }).click();
		await expect(page.getByText('Entrée de soutien supprimée.')).toBeVisible();
		await expect.poll(() => mock.state.supportEntries.some((entry) => entry.title === 'Cagnotte E2E modifiée')).toBe(false);
		await page.getByRole('tab', { name: /Soutenir/ }).focus();
		await page.keyboard.press('End');
		await expect(page.getByRole('tab', { name: /Journal/ })).toBeFocused();
		await expect(page.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', 'admin-tab-audit');
		await expect(page.getByRole('tabpanel')).toContainText('Modification · Donjons');
		await expect(page.getByRole('tabpanel')).toContainText('Grange du Tournesol Affamé');
		await page.getByRole('tabpanel').locator('summary').first().click();
		await expect(page.getByRole('tabpanel')).toContainText('Ancienne grange → Grange du Tournesol Affamé');
		await expect(page.getByRole('tabpanel')).not.toContainText('"old"');
		await page.getByRole('tab', { name: 'Catalogue' }).click();
		await expect(page.getByRole('button', { name: 'Donjons', exact: true })).toBeVisible();
		await expect(page.getByRole('button', { name: 'Combats', exact: true })).toHaveCount(0);
		await page.getByRole('button', { name: 'Classes', exact: true }).click();
		await page.getByLabel('Identifiant').fill('classe-e2e');
		await page.getByLabel('Nom', { exact: true }).fill('Classe E2E');
		await page.getByLabel('URL de l’image').fill('https://exemple.test/image.png');
		await expect(page.getByText('Hôtes autorisés en HTTPS')).toBeVisible();
		await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
		await expect(page.getByText(/URL d’image invalide/)).toBeVisible();
		await expect(page.locator('.notice')).toBeFocused();
		// Deux onglets d’un même navigateur et deux sessions simulées successives.
		const shared = await page.context().newPage();
		await shared.goto(APP_URL + '/publier');
		const text = shared.locator('textarea[name="description"]');
		await text.fill('Saisie privée du premier compte');
		await expect.poll(() => shared.evaluate((key) => localStorage.getItem(key), key)).toContain('Saisie privée');
		mock.state.rejectWrites = true;
		const limited = await page.request.post(APP_URL + '/publier', { form: {}, headers: { origin: APP_URL } });
		expect(limited.status()).toBe(429);
		expect(limited.headers()['retry-after']).toBe('60');
		mock.state.rejectWrites = false;
		await page.goto(APP_URL + '/compte');
		await page.getByRole('button', { name: 'Se déconnecter' }).click();
		await expect(page).toHaveURL(APP_URL + '/');
		await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), key)).toBeNull();
		await expect(text).toHaveValue('');
		mock.state.sessionUserId = PUBLIC_AUTHOR_ID;
		await page.goto(APP_URL + '/connexion');
		await continueWithGoogle(page);
		await expect(page).toHaveURL(APP_URL + '/compte');
		await page.goto(APP_URL + '/publier');
		await expect(page.locator('input[name="owner"]')).toHaveValue(PUBLIC_AUTHOR_ID);
		await expect(page.locator('textarea[name="description"]')).toHaveValue('');
		await shared.close();
		// Deux contextes indépendants, deux serveurs et un seul budget partagé.
		const second = await browser.newPage();
		await second.goto(SECOND_URL + '/connexion');
		await continueWithGoogle(second);
		await expect(second).toHaveURL(SECOND_URL + '/compte');
		const write = (client: typeof page, origin: string) => client.request.post(origin + '/publier', { form: {}, headers: { origin } });
		mock.state.remainingWrites = 1;
		expect((await write(page, APP_URL)).status()).toBe(400);
		expect((await write(second, SECOND_URL)).status()).toBe(429);
		mock.state.remainingWrites = 1;
		expect((await write(second, SECOND_URL)).status()).toBe(400);
		mock.state.remainingWrites = undefined;
		await page.goto(APP_URL + '/compte');
		await page.locator('input[name="confirmation"]').fill('SUPPRIMER');
		page.once('dialog', (dialog) => dialog.accept());
		await page.getByRole('button', { name: 'Supprimer définitivement mon compte' }).click();
		await expect(page).toHaveURL(APP_URL + '/');
		expect((await second.request.get(SECOND_URL + '/compte/export')).status()).toBe(401);
		await second.goto(SECOND_URL + '/compte');
		await expect(second).toHaveURL(SECOND_URL + '/connexion');
		await page.goto(APP_URL + '/connexion');
		await continueWithGoogle(page);
		await expect(page).toHaveURL(APP_URL + '/compte');
		const newExport = await (await page.request.get(APP_URL + '/compte/export')).json();
		expect(newExport.account.id).not.toBe(PUBLIC_AUTHOR_ID);
		expect(newExport.publications).toHaveLength(0);
		expect((await second.request.get(SECOND_URL + '/compte/export')).status()).toBe(401);
		await second.close();
	});
});
