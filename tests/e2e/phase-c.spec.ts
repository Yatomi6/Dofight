import { spawn, type ChildProcess } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { offlineEnvKeys } from './env';
import { MOCK_URL, PUBLIC_AUTHOR_ID, PUBLIC_FIGHT_GRANGE_ID, TEST_USER, startMockSupabase, type MockSupabase } from './mock-supabase';
import { continueWithDiscord, expectAccessible } from './support';

const MOCK_PORT = 54323;
const APP_PORT = 4175;
const APP_URL = `http://127.0.0.1:${APP_PORT}`;

let mock: MockSupabase;
const servers: ChildProcess[] = [];

test.describe.configure({ mode: 'serial' });

test.describe('confiance et modération', () => {
	test.beforeAll(async () => {
		mock = await startMockSupabase(MOCK_PORT);
		const env: NodeJS.ProcessEnv = { ...process.env };
		for (const key of offlineEnvKeys) env[key] = '';
		env.SUPABASE_URL = MOCK_URL.replace(String(54321), String(MOCK_PORT));
		env.SUPABASE_PUBLISHABLE_KEY = 'test-anon-key';
		env.ADSENSE_CMP_CERTIFIED = 'true';
		let output = '';
		const preview = spawn('npm', ['run', 'preview', '--', '--host', '127.0.0.1', '--port', String(APP_PORT), '--bypass-lock'], {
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
		const deadline = Date.now() + 30_000;
		let detail = '';
		while (Date.now() < deadline && preview.exitCode === null) {
			try {
				const response = await fetch(`http://127.0.0.1:${APP_PORT}/api/health`);
				if (response.ok) return;
				detail = `HTTP ${response.status} ${await response.text()}`;
			} catch (error) {
				detail = String(error);
			}
			await new Promise((resolve) => setTimeout(resolve, 200));
		}
		throw new Error(`Le serveur de prévisualisation phase C n’a pas démarré (${detail}). ${output}`);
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

	test('pages de confiance publiques et demande de retrait sans compte', async ({ page }) => {
		await page.goto(`${APP_URL}/regles-records`);
		await expect(page.getByRole('heading', { level: 1, name: 'Règles des records et des performances' })).toBeVisible();
		await expect(page.locator('main')).toContainText('2026-12-22');
		await expect(page.locator('main')).toContainText('Record contesté ou performance invérifiable');
		await expectAccessible(page, '/regles-records');

		await page.goto(`${APP_URL}/retrait-contenu`);
		await expect(page.getByRole('heading', { level: 1, name: 'Retrait de contenu et droits' })).toBeVisible();
		await expect(page.locator('main')).toContainText('sans compte Dofight');
		await expectAccessible(page, '/retrait-contenu');
		await page.locator('input[name="requesterName"]').fill('Alice Martin');
		await page.locator('input[name="requesterEmail"]').fill('alice@example.test');
		await page.locator('select[name="targetType"]').selectOption('profile');
		await page.locator('input[name="targetUrl"]').fill('https://dofight.test/auteurs/123');
		await page.locator('input[name="targetLabel"]').fill('Profil concerné');
		await page.locator('textarea[name="message"]').fill('Demande de retrait pour un profil qui me concerne directement.');
		await page.getByRole('button', { name: 'Envoyer la demande de retrait' }).click();
		await expect(page.getByRole('status').filter({ hasText: 'Demande de retrait enregistrée' })).toBeVisible();
		expect(mock.state.removals).toHaveLength(1);
		expect(mock.state.removals[0]).toMatchObject({ requester_name: 'Alice Martin', requester_email: 'alice@example.test', target_type: 'profile', status: 'open' });
		await page.getByRole('status').filter({ hasText: 'Demande de retrait enregistrée' }).waitFor();

		await page.goto(`${APP_URL}/cgu`);
		await expect(page.getByRole('heading', { level: 1, name: 'Conditions générales d’utilisation' })).toBeVisible();
		await expect(page.locator('main')).toContainText('Licence de diffusion et propriété de tes contenus');
		await expect(page.locator('main')).toContainText('version du 22 décembre 2026');
		await expect(page.locator('main')).toContainText('identifiant 2026-12-22');
		await expectAccessible(page, '/cgu');

		await page.goto(`${APP_URL}/confidentialite`);
		await expect(page.locator('main')).toContainText('Services tiers et sous-traitants');
		await expect(page.locator('main')).toContainText('Après ton clic ou ouverture d’un lien');
		await expectAccessible(page, '/confidentialite');

		await page.goto(`${APP_URL}/soutenir`);
		await expect(page.locator('main')).toContainText('Ko-fi');
		await expect(page.locator('main')).toContainText('sans abonnement');
	});

	test('la vidéo reste une façade locale avant le clic puis se charge', async ({ page }) => {
		await page.goto(`${APP_URL}/combats/${PUBLIC_FIGHT_GRANGE_ID}`);
		const requests: string[] = [];
		page.on('request', (request) => requests.push(request.url()));
		await expect(page.locator('.video-facade')).toBeVisible();
		await expect(page.locator('.video-facade')).toContainText('n’est chargée qu’après ton clic');
		await expect(page.locator('iframe')).toHaveCount(0);
		await expect(page.locator('video')).toHaveCount(0);
		expect(requests.filter((url) => url.includes('combat-grange.mp4'))).toEqual([]);
		await page.getByRole('button', { name: 'Lire la vidéo' }).click();
		await expect(page.locator('video.video-frame')).toBeVisible();
		await expect(page.locator('iframe')).toHaveCount(0);
		await page.getByRole('button', { name: 'Masquer le lecteur' }).click();
		await expect(page.locator('video')).toHaveCount(0);
		await expect(page.locator('.video-facade')).toBeVisible();
		await expectAccessible(page, 'fiche combat façade vidéo');
	});

	test('CGU versionnées, signalements multi-cibles et rôle modérateur restreint', async ({ page }) => {
		test.slow();
		mock.state.reports = [];
		mock.state.sanctions = [];
		mock.state.bannedUsers = [];
		mock.state.moderatorUsers = [];
		mock.state.admin = false;
		mock.state.termsAcceptedVersion = null;

		await page.goto(`${APP_URL}/connexion`);
		await continueWithDiscord(page);
		await expect(page).toHaveURL(`${APP_URL}/compte`);
		expect(mock.state.termsAcceptedVersion).toBe('2026-12-22');

		mock.state.termsAcceptedVersion = null;
		await page.goto(`${APP_URL}/combats/${PUBLIC_FIGHT_GRANGE_ID}`);
		const banner = page.locator('.site-banner', { hasText: 'conditions générales' });
		await expect(banner).toContainText('Les conditions générales d’utilisation ont été mises à jour');
		await banner.getByRole('link', { name: 'Les lire et les accepter' }).click();
		await expect(page).toHaveURL(`${APP_URL}/cgu`);
		await page.getByRole('checkbox').check();
		await page.getByRole('button', { name: 'Accepter ces conditions' }).click();
		await expect(page.getByRole('status').filter({ hasText: 'Conditions générales acceptées' })).toBeVisible();
		expect(mock.state.termsAcceptedVersion).toBe('2026-12-22');
		await page.goto(`${APP_URL}/`);
		await expect(page.locator('.site-banner', { hasText: 'conditions générales' })).toHaveCount(0);

		await page.goto(`${APP_URL}/combats/${PUBLIC_FIGHT_GRANGE_ID}`);
		await expect(page.locator('iframe')).toHaveCount(0);
		await page.locator('#signaler summary').click();
		await page.locator('select[name="target"]').selectOption('record');
		await page.locator('input[name="reasons"][value="record_conteste"]').check();
		await page.locator('#signaler textarea[name="message"]').fill('Temps incohérent avec la vidéo.');
		await page.getByRole('button', { name: 'Envoyer le signalement' }).click();
		await expect(page.locator('.notice').filter({ hasText: 'Signalement envoyé' })).toBeVisible();
		expect(mock.state.reports).toHaveLength(1);
		expect(mock.state.reports[0]).toMatchObject({ target_type: 'record', target_id: PUBLIC_FIGHT_GRANGE_ID, target_label: expect.stringContaining('Record ou performance'), reasons: ['record_conteste'] });

		await page.locator('#signaler summary').click();
		await page.locator('select[name="target"]').selectOption('record');
		await page.locator('input[name="reasons"][value="record_conteste"]').check();
		await page.getByRole('button', { name: 'Envoyer le signalement' }).click();
		await expect(page.locator('.notice').filter({ hasText: 'déjà signalé' })).toBeVisible();
		expect(mock.state.reports).toHaveLength(1);

		await page.goto(`${APP_URL}/auteurs/${PUBLIC_AUTHOR_ID}`);
		await page.locator('.report-panel summary').click();
		await page.locator('.report-panel input[name="reasons"][value="usurpation"]').check();
		await page.locator('.report-panel textarea[name="message"]').fill('Profil suspect.');
		await page.locator('.report-panel').getByRole('button', { name: 'Envoyer le signalement' }).click();
		await expect(page.locator('.notice').filter({ hasText: 'Signalement envoyé' })).toBeVisible();
		expect(mock.state.reports.some((report) => report.target_type === 'profile' && report.target_id === PUBLIC_AUTHOR_ID)).toBe(true);

		mock.state.moderatorUsers = [TEST_USER.id];
		await page.goto(`${APP_URL}/administration?tab=audit`);
		await expect(page.getByRole('heading', { level: 1, name: 'Modération' })).toBeVisible();
		await expect(page.getByRole('tab', { name: /Publications/ })).toBeVisible();
		await expect(page.getByRole('tab', { name: 'Catalogue' })).toHaveCount(0);
		await expect(page.getByRole('tab', { name: /Journal/ })).toHaveCount(0);
		await expect(page.getByRole('tab', { name: 'Site' })).toHaveCount(0);
		await expectAccessible(page, '/administration modérateur');

		await page.goto(`${APP_URL}/administration?tab=reports`);
		const recordReport = page.locator('article.admin-row', { hasText: 'Record contesté ou performance invérifiable' });
		await expect(recordReport).toContainText('Cible : Record ou performance');
		await recordReport.getByRole('button', { name: 'Marquer traité' }).click();
		await expect(page.locator('.notice').filter({ hasText: 'Signalement marqué comme traité' })).toBeVisible();
		expect(mock.state.reports.find((report) => report.target_type === 'record')?.status).toBe('resolved');

		await page.goto(`${APP_URL}/administration?tab=users`);
		const authorRow = page.locator('article.admin-row', { hasText: PUBLIC_AUTHOR_ID });
		await expect(authorRow).toBeVisible();
		await authorRow.locator('summary', { hasText: 'Avertir' }).click();
		await authorRow.getByLabel('Motif de l’avertissement pour Yatomi').fill('Rappel de test E2E');
		await authorRow.getByRole('button', { name: 'Envoyer l’avertissement' }).click();
		await expect(page.locator('.notice').filter({ hasText: 'Avertissement enregistré' })).toBeVisible();
		expect(mock.state.sanctions.some((sanction) => sanction.user_id === PUBLIC_AUTHOR_ID && sanction.kind === 'warning')).toBe(true);

		await page.goto(`${APP_URL}/administration?tab=users`);
		const authorRowAgain = page.locator('article.admin-row', { hasText: PUBLIC_AUTHOR_ID });
		await expect(authorRowAgain.getByText('Bannir définitivement')).toHaveCount(0);
		await authorRowAgain.locator('summary', { hasText: 'Suspendre' }).click();
		await authorRowAgain.getByLabel('Motif de la suspension pour Yatomi').fill('Suspension de test E2E');
		await authorRowAgain.locator('select[name="days"]').selectOption('3');
		await authorRowAgain.getByRole('button', { name: 'Suspendre temporairement' }).click();
		await expect(page.locator('.notice').filter({ hasText: 'Compte suspendu pour 3 jours' })).toBeVisible();
		expect(mock.state.sanctions.some((sanction) => sanction.user_id === PUBLIC_AUTHOR_ID && sanction.kind === 'suspension')).toBe(true);
		expect(mock.state.bannedUsers.some((entry) => entry.user_id === PUBLIC_AUTHOR_ID)).toBe(true);

		await page.goto(`${APP_URL}/administration?tab=users`);
		const suspendedRow = page.locator('article.admin-row', { hasText: PUBLIC_AUTHOR_ID });
		await suspendedRow.getByRole('button', { name: 'Réactiver' }).click();
		await expect(page.locator('.notice').filter({ hasText: 'Suspension levée' })).toBeVisible();
		expect(mock.state.bannedUsers.some((entry) => entry.user_id === PUBLIC_AUTHOR_ID)).toBe(false);

		await page.goto(`${APP_URL}/combats/${PUBLIC_FIGHT_GRANGE_ID}`);
		await expect(page.getByRole('button', { name: 'Retirer définitivement cette capture' })).toBeVisible();

		mock.state.sanctions.unshift({
			id: 'sanction-compte-e2e',
			user_id: TEST_USER.id,
			kind: 'warning',
			reason: 'Avertissement visible sur Mon compte',
			issued_by: null,
			issued_at: new Date().toISOString(),
			expires_at: null,
			lifted_at: null,
			lifted_by: null,
			lift_reason: ''
		});
		await page.goto(`${APP_URL}/compte`);
		await expect(page.getByRole('heading', { name: /Sanctions et recours/ })).toBeVisible();
		await expect(page.locator('.sanction-item')).toContainText('Avertissement visible sur Mon compte');
		await expect(page.locator('a[href^="mailto:dofightsite@gmail.com"]').first()).toBeVisible();
		mock.state.sanctions = mock.state.sanctions.filter((sanction) => sanction.id !== 'sanction-compte-e2e');
	});

	test('administration : traitement des demandes de retrait et journal', async ({ page }) => {
		test.slow();
		mock.state.reports = [];
		mock.state.sanctions = [];
		mock.state.bannedUsers = [];
		mock.state.moderatorUsers = [];
		mock.state.admin = false;
		mock.state.termsAcceptedVersion = '2026-12-22';
		mock.state.removals = [];

		await page.goto(`${APP_URL}/retrait-contenu`);
		await page.locator('input[name="requesterName"]').fill('Bob Demandeur');
		await page.locator('input[name="requesterEmail"]').fill('bob@example.test');
		await page.locator('select[name="targetType"]').selectOption('screenshot');
		await page.locator('input[name="targetLabel"]').fill('Capture de test');
		await page.locator('textarea[name="message"]').fill('Merci de retirer cette capture qui expose mon personnage.');
		await page.getByRole('button', { name: 'Envoyer la demande de retrait' }).click();
		await expect(page.getByRole('status').filter({ hasText: 'Demande de retrait enregistrée' })).toBeVisible();
		expect(mock.state.removals).toHaveLength(1);

		await page.goto(`${APP_URL}/connexion`);
		await continueWithDiscord(page);
		await expect(page).toHaveURL(`${APP_URL}/compte`);
		mock.state.admin = true;
		await page.goto(`${APP_URL}/administration?tab=removals`);
		await expect(page.getByRole('heading', { level: 1, name: 'Administration' })).toBeVisible();
		await expect(page.getByRole('tab', { name: /Retraits \(1\)/ })).toBeVisible();
		await expect(page.getByRole('tab', { name: /Journal/ })).toBeVisible();
		const removalRow = page.locator('article.admin-row', { hasText: 'Bob Demandeur' });
		await expect(removalRow).toContainText('Capture d’écran');
		await removalRow.locator('input[name="note"]').fill('Traitée par test E2E');
		await removalRow.getByRole('button', { name: 'Marquer traitée' }).click();
		await expect(page.locator('.notice').filter({ hasText: 'Demande de retrait marquée comme traitée' })).toBeVisible();
		expect(mock.state.removals[0]).toMatchObject({ status: 'resolved', handling_note: 'Traitée par test E2E' });
		await expectAccessible(page, '/administration retraits');
	});
});
