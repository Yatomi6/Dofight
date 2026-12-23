import { defineConfig, devices } from '@playwright/test';
import { offlineEnvKeys, PUBLIC_MOCK_URL } from './tests/e2e/env';

const testEnv = Object.fromEntries([...Object.entries(process.env).filter((entry): entry is [string, string] => entry[1] !== undefined), ...offlineEnvKeys.map((key) => [key, ''] as [string, string])]);
const previewEnv: Record<string, string> = {
	...testEnv,
	SUPABASE_URL: PUBLIC_MOCK_URL,
	SUPABASE_PUBLISHABLE_KEY: 'test-anon-key',
	ADSENSE_CMP_CERTIFIED: 'true'
};

export default defineConfig({
	testDir: './tests/e2e',
	fullyParallel: true,
	forbidOnly: Boolean(process.env.CI),
	retries: process.env.CI ? 1 : 0,
	reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
	use: {
		baseURL: 'http://127.0.0.1:4173',
		trace: 'retain-on-failure',
		screenshot: 'only-on-failure'
	},
	projects: [
		{ name: 'chromium', testIgnore: [/mobile\.spec\.ts/, /cross-browser\.spec\.ts/], use: { ...devices['Desktop Chrome'] } },
		{ name: 'mobile-chromium', testMatch: /mobile\.spec\.ts/, use: { ...devices['Pixel 7'] } },
		{ name: 'firefox', testMatch: /cross-browser\.spec\.ts/, use: { ...devices['Desktop Firefox'] } },
		// WebKit exige des bibliothèques système absentes de certains postes : activé en CI ou avec PLAYWRIGHT_WEBKIT=1.
		...(process.env.CI || process.env.PLAYWRIGHT_WEBKIT === '1' ? [{ name: 'webkit', testMatch: /cross-browser\.spec\.ts/, use: { ...devices['Desktop Safari'] } }] : [])
	],
	webServer: [
		{
			command: 'node tests/e2e/public-mock-server.ts',
			url: `${PUBLIC_MOCK_URL}/health`,
			reuseExistingServer: false,
			timeout: 30_000
		},
		{
			command: 'npm run build && npm run preview -- --host 127.0.0.1 --port 4173',
			url: 'http://127.0.0.1:4173/api/health',
			reuseExistingServer: false,
			timeout: 120_000,
			env: previewEnv
		}
	]
});
