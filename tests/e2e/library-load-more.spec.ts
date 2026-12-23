import { spawn, type ChildProcess } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { offlineEnvKeys } from './env';
import { startMockSupabase, type MockSupabase } from './mock-supabase';

const MOCK_PORT = 54325;
const MOCK_URL = `http://127.0.0.1:${MOCK_PORT}`;
const APP_PORT = 4177;
const APP_URL = `http://127.0.0.1:${APP_PORT}`;

let mock: MockSupabase;
let preview: ChildProcess;

test.describe('bibliothèque — bouton Charger plus', () => {
	test.beforeAll(async () => {
		mock = await startMockSupabase(MOCK_PORT, { extraPublicFights: 21 });
		const env: NodeJS.ProcessEnv = { ...process.env };
		for (const key of offlineEnvKeys) env[key] = '';
		env.SUPABASE_URL = MOCK_URL;
		env.SUPABASE_PUBLISHABLE_KEY = 'test-anon-key';
		env.ADSENSE_CMP_CERTIFIED = 'true';
		let output = '';
		preview = spawn('npm', ['run', 'preview', '--', '--host', '127.0.0.1', '--port', String(APP_PORT), '--strictPort', '--bypass-lock'], {
			cwd: process.cwd(),
			env,
			stdio: ['ignore', 'pipe', 'pipe']
		});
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
				const response = await fetch(`${APP_URL}/api/health`);
				if (response.ok) return;
				detail = `HTTP ${response.status} ${await response.text()}`;
			} catch (error) {
				detail = String(error);
			}
			await new Promise((resolve) => setTimeout(resolve, 200));
		}
		throw new Error(`Le serveur de prévisualisation « Charger plus » n’a pas démarré (${detail}). ${output}`);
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

	test('charge la page suivante, puis un rechargement sur ?page=2 conserve les deux pages', async ({ page }) => {
		await page.goto(`${APP_URL}/combats`);
		await expect(page.locator('.result-count')).toContainText('25 combats · 20 affichés');
		await expect(page.locator('.fight-row')).toHaveCount(20);

		await page.getByRole('button', { name: 'Charger plus de combats' }).click();
		await expect(page).toHaveURL(/\/combats\?page=2$/);
		await expect(page.locator('.result-count')).toHaveText('25 combats');
		await expect(page.locator('.fight-row')).toHaveCount(25);
		await expect(page.getByRole('button', { name: 'Charger plus de combats' })).toHaveCount(0);

		await page.reload();
		await expect(page).toHaveURL(/\/combats\?page=2$/);
		await expect(page.locator('.result-count')).toHaveText('25 combats');
		await expect(page.locator('.fight-row')).toHaveCount(25);
		await expect(page.getByRole('button', { name: 'Charger plus de combats' })).toHaveCount(0);
	});
});
