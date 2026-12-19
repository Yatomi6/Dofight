import { spawn, type ChildProcess } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { offlineEnvKeys } from './env';
import { MOCK_URL, TEST_FIGHT_ID, TEST_USER, startMockSupabase, type MockSupabase } from './mock-supabase';
import { expectAccessible } from './support';

const APP_PORT = 4174;
const APP_URL = `http://127.0.0.1:${APP_PORT}`;

let mock: MockSupabase;
let preview: ChildProcess;

test.describe('parcours authentifiés avec Supabase simulé', () => {
	test.beforeAll(async () => {
		mock = await startMockSupabase();
		const env: NodeJS.ProcessEnv = { ...process.env };
		for (const key of offlineEnvKeys) env[key] = '';
		env.SUPABASE_URL = MOCK_URL;
		env.SUPABASE_PUBLISHABLE_KEY = 'test-anon-key';
		let output = '';
		preview = spawn('npm', ['run', 'preview', '--', '--host', '127.0.0.1', '--port', String(APP_PORT), '--bypass-lock'], {
			cwd: process.cwd(),
			env,
			stdio: ['ignore', 'pipe', 'pipe']
		});
		preview.stdout?.on('data', (chunk) => { output += String(chunk); });
		preview.stderr?.on('data', (chunk) => { output += String(chunk); });
		preview.on('exit', (code) => { output += `\n[preview exit ${code}]`; });
		const deadline = Date.now() + 30_000;
		let detail = '';
		while (Date.now() < deadline && preview.exitCode === null) {
			try {
				const response = await fetch(`${APP_URL}/api/health`);
				if (response.ok) return;
				detail = `HTTP ${response.status} ${await response.text()}`;
			} catch (error) {
				detail = String(error);
			}
			await new Promise((resolve) => setTimeout(resolve, 200));
		}
		throw new Error(`Le serveur de prévisualisation authentifié n’a pas démarré (${detail}). ${output}`);
	});

	test.afterAll(async () => {
		if (preview && preview.exitCode === null) {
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

	test('se connecter, publier un combat puis modifier sa publication', async ({ page }) => {
		await page.goto(`${APP_URL}/connexion`);
		await expect(page.getByRole('heading', { level: 1, name: 'Connexion' })).toBeVisible();
		await page.getByLabel('Adresse e-mail').fill(TEST_USER.email);
		await page.getByLabel('Mot de passe').fill(TEST_USER.password);
		await page.getByRole('button', { name: 'Se connecter', exact: true }).last().click();

		await expect(page).toHaveURL(`${APP_URL}/compte`);
		await expect(page.getByRole('heading', { level: 1, name: 'Mon compte' })).toBeVisible();
		await expect(page.getByText(TEST_USER.email)).toBeVisible();
		await expect(page.getByLabel('Pseudo public')).toHaveValue(TEST_USER.displayName);
		await expectAccessible(page, '/compte connecté');

		await page.getByRole('link', { name: 'Publier un combat' }).click();
		await expect(page).toHaveURL(`${APP_URL}/publier`);
		await expectAccessible(page, '/publier connecté');
		await page.getByRole('combobox', { name: /Rechercher un donjon/ }).fill('Grange');
		const option = page.getByRole('option', { name: /Grange du Tournesol Affamé/ });
		await expect(option).toBeVisible();
		await option.click();
		await expect(page.locator('.selected-encounter')).toContainText('Grange du Tournesol Affamé');
		await page.getByRole('button', { name: 'Ajouter Iop' }).click();
		await page.getByRole('checkbox', { name: 'Jardinier aguerri' }).check();
		const videoUrl = 'https://exemple.test/e2e-combat.mp4';
		await page.getByLabel(/Lien de la vidéo/).fill(videoUrl);
		await page.getByLabel(/Description/).fill('Combat E2E publié depuis le navigateur.');
		const publishButton = page.getByRole('button', { name: 'Publier le combat' });
		await expect(publishButton).toBeEnabled();
		await publishButton.click();

		await expect(page).toHaveURL(`${APP_URL}/combats/${TEST_FIGHT_ID}`);
		await expect(page.getByRole('heading', { level: 1, name: 'Grange du Tournesol Affamé' })).toBeVisible();
		await expect(page.getByText('Combat E2E publié depuis le navigateur.')).toBeVisible();
		await expectAccessible(page, '/combats/:id publié');
		expect(mock.state.fight).toMatchObject({
			id: TEST_FIGHT_ID,
			encounter_id: 'grange-du-tournesol',
			turns: 8,
			duration_seconds: 300,
			video_url: videoUrl,
			description: 'Combat E2E publié depuis le navigateur.',
			participants: [{ position: 1, class_id: 'iop', level: 200, stuff: null }],
			achievement_ids: ['succes-tournesol']
		});

		await page.goto(`${APP_URL}/compte`);
		await expect(page.getByRole('heading', { level: 2, name: 'Modifier mes publications' })).toBeVisible();
		await expect(page.getByText(/Grange du Tournesol Affamé/)).toBeVisible();
		await page.getByRole('link', { name: 'Modifier' }).click();
		await expect(page).toHaveURL(`${APP_URL}/compte/combats/${TEST_FIGHT_ID}`);
		await expect(page.getByRole('heading', { level: 1, name: 'Modifier une publication' })).toBeVisible();
		await expect(page.getByLabel('Tours')).toHaveValue('8');
		await expect(page.getByLabel(/Description/)).toHaveValue('Combat E2E publié depuis le navigateur.');
		await expect(page.getByRole('checkbox', { name: 'Jardinier aguerri' })).toBeChecked();
		await expectAccessible(page, '/compte/combats/:id');

		await page.getByLabel('Tours').fill('11');
		await page.getByLabel(/Description/).fill('Description modifiée depuis le navigateur.');
		const saveButton = page.getByRole('button', { name: 'Enregistrer les modifications' });
		await expect(saveButton).toBeEnabled();
		await saveButton.click();

		await expect(page).toHaveURL(`${APP_URL}/compte`);
		await expect(page.getByText(/11 tours/)).toBeVisible();
		await page.goto(`${APP_URL}/combats/${TEST_FIGHT_ID}`);
		await expect(page.getByRole('heading', { level: 1, name: 'Grange du Tournesol Affamé' })).toBeVisible();
		await expect(page.locator('dt:has-text("Nombre de tours") + dd')).toHaveText('11');
		await expect(page.getByText('Description modifiée depuis le navigateur.')).toBeVisible();
		expect(mock.state.fight).toMatchObject({
			turns: 11,
			description: 'Description modifiée depuis le navigateur.'
		});

		mock.state.admin = true;
		await page.goto(`${APP_URL}/administration`);
		await expect(page.getByRole('heading', { level: 1, name: 'Administration' })).toBeVisible();
		await expectAccessible(page, '/administration');
		const publicationsTab = page.getByRole('tab', { name: /Publications/ });
		const reportsTab = page.getByRole('tab', { name: /Signalements/ });
		await publicationsTab.focus();
		await page.keyboard.press('ArrowRight');
		await expect(reportsTab).toBeFocused();
		await expect(reportsTab).toHaveAttribute('aria-selected', 'true');
		await expect(page.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', 'admin-tab-reports');
		await page.keyboard.press('End');
		await expect(page.getByRole('tab', { name: /Journal/ })).toBeFocused();
		await expect(page.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', 'admin-tab-audit');
	});
});
