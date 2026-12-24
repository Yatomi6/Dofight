import { spawn, type ChildProcess } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { offlineEnvKeys } from './env';
import { MOCK_URL, PUBLIC_AUTHOR_ID, PUBLIC_FIGHT_GRANGE_ID, PUBLIC_SOLO_AUTHOR_ID, TEST_USER, startMockSupabase, type MockSupabase } from './mock-supabase';
import { continueWithDiscord, continueWithGoogle, expectAccessible } from './support';

const MOCK_PORT = 54324;
const APP_PORT = 4176;
const APP_URL = `http://127.0.0.1:${APP_PORT}`;

let mock: MockSupabase;
const servers: ChildProcess[] = [];

test.describe.configure({ mode: 'serial' });

test.describe('phase D : parcours utilisateurs complets', () => {
	test.beforeAll(async () => {
		mock = await startMockSupabase(MOCK_PORT);
		const env: NodeJS.ProcessEnv = { ...process.env };
		for (const key of offlineEnvKeys) env[key] = '';
		env.SUPABASE_URL = MOCK_URL.replace(String(54321), String(MOCK_PORT));
		env.SUPABASE_PUBLISHABLE_KEY = 'test-anon-key';
		env.ADSENSE_CMP_CERTIFIED = 'true';
		let output = '';
		const preview = spawn('npm', ['run', 'preview', '--', '--host', '127.0.0.1', '--port', String(APP_PORT), '--strictPort', '--bypass-lock'], {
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
		throw new Error(`Le serveur de prévisualisation phase D n’a pas démarré (${detail}). ${output}`);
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

	test('authentification : lien profond, refus, annulation, expiration et fournisseur indisponible', async ({ page }) => {
		mock.expireSessions();
		mock.state.oauthError = null;
		mock.state.loginUserId = undefined;
		mock.state.termsAcceptedVersion = null;

		// Lien profond vers un combat : la connexion revient sur la fiche.
		await page.goto(`${APP_URL}/combats/${PUBLIC_FIGHT_GRANGE_ID}`);
		await page.getByRole('link', { name: 'Connexion' }).click();
		await expect(page).toHaveURL(`${APP_URL}/connexion?next=%2Fcombats%2F${PUBLIC_FIGHT_GRANGE_ID}`);
		await expect(page.locator('input[name="next"]')).toHaveValue(`/combats/${PUBLIC_FIGHT_GRANGE_ID}`);

		// Les CGU sont obligatoires avant le départ vers Discord.
		await page.getByRole('button', { name: 'Continuer avec Discord' }).click();
		await expect(page).toHaveURL(`${APP_URL}/connexion?next=%2Fcombats%2F${PUBLIC_FIGHT_GRANGE_ID}`);
		await expect(page.getByRole('checkbox')).not.toBeChecked();
		const refusedTerms = await page.request.post(`${APP_URL}/connexion?/discord`, {
			form: { next: `/combats/${PUBLIC_FIGHT_GRANGE_ID}` },
			headers: { origin: APP_URL }
		});
		expect(refusedTerms.status()).toBe(400);
		expect(mock.state.termsAcceptedVersion).toBeNull();

		// Refus explicite du fournisseur : retour sur la connexion, aucune session ni acceptation.
		mock.state.oauthError = 'denied';
		await continueWithDiscord(page);
		await expect(page).toHaveURL(`${APP_URL}/connexion?erreur=oauth`);
		await expect(page.getByRole('alert')).toContainText('La connexion a échoué ou a été annulée');
		expect(mock.state.termsAcceptedVersion).toBeNull();
		await expect(page.getByRole('link', { name: 'Mon compte' })).toHaveCount(0);

		// Fournisseur indisponible : erreur 503, aucune session créée, nouvelle tentative possible.
		mock.state.oauthError = 'unavailable';
		await page.goto(`${APP_URL}/connexion?next=/combats/${PUBLIC_FIGHT_GRANGE_ID}`);
		await page.getByRole('checkbox').check();
		const [unavailable] = await Promise.all([page.waitForResponse((response) => response.url().includes('/auth/v1/authorize')), page.getByRole('button', { name: 'Continuer avec Discord' }).click()]);
		expect(unavailable.status()).toBe(503);
		expect(mock.state.termsAcceptedVersion).toBeNull();
		mock.state.oauthError = null;

		// Connexion complète après annulation : retour sur la fiche et acceptation des CGU.
		await page.goto(`${APP_URL}/connexion?next=/combats/${PUBLIC_FIGHT_GRANGE_ID}`);
		await continueWithDiscord(page);
		await expect(page).toHaveURL(`${APP_URL}/combats/${PUBLIC_FIGHT_GRANGE_ID}`);
		await expect(page.getByRole('heading', { level: 1, name: 'Grange du Tournesol Affamé' })).toBeVisible();
		expect(mock.state.termsAcceptedVersion).toBe('2026-12-22');
		await expect(page.getByRole('link', { name: 'Mon compte' })).toBeVisible();

		// Session expirée : retour à la connexion puis reprise vers la page demandée.
		mock.expireSessions();
		await page.goto(`${APP_URL}/compte`);
		await expect(page).toHaveURL(`${APP_URL}/connexion`);
		await expect(page.getByRole('button', { name: 'Continuer avec Discord' })).toBeVisible();
		await continueWithDiscord(page);
		await expect(page).toHaveURL(`${APP_URL}/compte`);
		await expect(page.getByText('Connecté via Discord')).toBeVisible();
		await expect(page.locator('input[name="owner"]')).toHaveValue(TEST_USER.id);

		// Déconnexion : la page privée redemande une connexion.
		await page.getByRole('button', { name: 'Se déconnecter' }).click();
		await expect(page).toHaveURL(`${APP_URL}/`);
		await page.goto(`${APP_URL}/compte`);
		await expect(page).toHaveURL(`${APP_URL}/connexion`);
		await expectAccessible(page, '/connexion après déconnexion');

		// Connexion Google : même flux PKCE, fournisseur affiché sur le compte.
		await continueWithGoogle(page);
		await expect(page).toHaveURL(`${APP_URL}/compte`);
		await expect(page.getByText('Connecté via Google')).toBeVisible();
		await page.getByRole('button', { name: 'Se déconnecter' }).click();
		await expect(page).toHaveURL(`${APP_URL}/`);
	});

	test('deux comptes indépendants : communauté, modération, sanctions et suppression', async ({ browser }) => {
		test.slow();
		mock.expireSessions();
		mock.state.oauthError = null;
		mock.state.loginUserId = undefined;
		mock.state.sessionUserId = undefined;
		mock.state.termsAcceptedVersion = null;
		mock.state.admin = false;
		mock.state.moderatorUsers = [];
		mock.state.reports = [];
		mock.state.sanctions = [];
		mock.state.bannedUsers = [];
		mock.state.favorites = [];
		mock.state.follows = [];
		mock.state.savedFilters = [];
		mock.state.removals = [];
		mock.state.timestamps = mock.state.timestamps.filter((marker) => marker.author_id !== PUBLIC_SOLO_AUTHOR_ID && marker.author_id !== PUBLIC_AUTHOR_ID);

		const authorContext = await browser.newContext();
		const memberContext = await browser.newContext();
		const authorPage = await authorContext.newPage();
		const memberPage = await memberContext.newPage();

		// Auteur (A) et membre (B) se connectent dans deux contextes indépendants.
		mock.state.loginUserId = PUBLIC_AUTHOR_ID;
		await authorPage.goto(`${APP_URL}/connexion?next=/compte`);
		await continueWithDiscord(authorPage);
		await expect(authorPage).toHaveURL(`${APP_URL}/compte`);
		await expect(authorPage.getByLabel('Pseudo public')).toHaveValue('Yatomi');

		mock.state.loginUserId = PUBLIC_SOLO_AUTHOR_ID;
		await memberPage.goto(`${APP_URL}/connexion?next=/compte`);
		await continueWithDiscord(memberPage);
		await expect(memberPage).toHaveURL(`${APP_URL}/compte`);
		await expect(memberPage.getByLabel('Pseudo public')).toHaveValue('Soliste E2E');
		expect(mock.state.termsAcceptedVersion).toBe('2026-12-22');

		// B : favori, suivi, filtre enregistré, proposition de timecode et signalement.
		await memberPage.goto(`${APP_URL}/combats/${PUBLIC_FIGHT_GRANGE_ID}`);
		await memberPage.getByRole('button', { name: /Ajouter aux favoris/ }).click();
		await expect(memberPage.getByText('Combat ajouté à tes favoris.')).toBeVisible();
		expect(mock.state.favorites).toEqual(expect.arrayContaining([expect.objectContaining({ user_id: PUBLIC_SOLO_AUTHOR_ID, fight_id: PUBLIC_FIGHT_GRANGE_ID })]));

		await memberPage.goto(`${APP_URL}/auteurs/${PUBLIC_AUTHOR_ID}`);
		await memberPage.getByRole('button', { name: 'Suivre cet auteur' }).click();
		await expect(memberPage.getByRole('button', { name: 'Ne plus suivre' })).toBeVisible();
		expect(mock.state.follows).toEqual([expect.objectContaining({ follower_id: PUBLIC_SOLO_AUTHOR_ID, author_id: PUBLIC_AUTHOR_ID })]);

		await memberPage.goto(`${APP_URL}/combats`);
		await memberPage.getByRole('button', { name: 'Crâ', exact: true }).click();
		await expect(memberPage).toHaveURL(/member=Cr%C3%A2/);
		await memberPage.getByLabel('Nom du filtre').fill('Soliste rapide');
		await memberPage.getByRole('button', { name: 'Enregistrer ce filtre' }).click();
		await expect(memberPage.getByText('Filtre enregistré.')).toBeVisible();
		await memberPage.reload();
		await expect(memberPage.getByRole('combobox', { name: 'Filtre enregistré', exact: true }).locator('option')).toHaveText(['Choisir un filtre…', 'Soliste rapide']);
		expect(mock.state.savedFilters).toEqual([expect.objectContaining({ user_id: PUBLIC_SOLO_AUTHOR_ID, name: 'Soliste rapide' })]);
		expect(mock.state.savedFilters.some((filter) => filter.user_id === PUBLIC_AUTHOR_ID)).toBe(false);

		await memberPage.goto(`${APP_URL}/combats/${PUBLIC_FIGHT_GRANGE_ID}`);
		const memberTimestampForm = memberPage.locator('.timestamp-form');
		await memberTimestampForm.getByLabel('Titre').fill('Phase du boss');
		await memberTimestampForm.getByLabel('Libellé').fill('Tour clé');
		await memberTimestampForm.getByLabel('Timecode').fill('2:05');
		await memberPage.getByRole('button', { name: 'Proposer un timecode' }).click();
		await expect(memberPage.getByText('Proposition envoyée. L’auteur du combat doit la valider.')).toBeVisible();
		await memberTimestampForm.getByLabel('Titre').fill('Phase du boss');
		await memberTimestampForm.getByLabel('Libellé').fill('À refuser');
		await memberTimestampForm.getByLabel('Timecode').fill('3:10');
		await memberPage.getByRole('button', { name: 'Proposer un timecode' }).click();
		await expect(memberPage.locator('.timestamp-pending')).toContainText('Tour clé');
		expect(mock.state.timestamps.filter((marker) => marker.fight_id === PUBLIC_FIGHT_GRANGE_ID && marker.author_id === PUBLIC_SOLO_AUTHOR_ID)).toHaveLength(2);

		await memberPage.locator('.report-panel summary').click();
		await memberPage.locator('.report-panel input[name="reasons"][value="contenu_inapproprie"]').check();
		await memberPage.locator('#signaler textarea[name="message"]').fill('Signalement envoyé par le second membre.');
		await memberPage.getByRole('button', { name: 'Envoyer le signalement' }).click();
		await expect(memberPage.locator('.notice').filter({ hasText: 'Signalement envoyé' })).toBeVisible();
		expect(mock.state.reports).toEqual([expect.objectContaining({ target_type: 'fight', target_id: PUBLIC_FIGHT_GRANGE_ID, reporter_id: PUBLIC_SOLO_AUTHOR_ID })]);

		// Un membre ne peut pas valider sa propre proposition ni accéder à l’administration.
		const ownProposal = mock.state.timestamps.find((marker) => marker.fight_id === PUBLIC_FIGHT_GRANGE_ID && marker.label === 'Tour clé')!;
		const forbiddenApproval = await memberPage.request.post(`${APP_URL}/combats/${PUBLIC_FIGHT_GRANGE_ID}?/approveTimestamp`, {
			form: { id: ownProposal.id },
			headers: { origin: APP_URL }
		});
		expect(forbiddenApproval.status()).toBe(403);
		const forbiddenAdmin = await memberPage.request.post(`${APP_URL}/administration?/deleteFight`, {
			form: { id: PUBLIC_FIGHT_GRANGE_ID },
			headers: { origin: APP_URL }
		});
		expect(forbiddenAdmin.status()).toBe(403);

		// A relit les propositions de B, en valide une et en refuse une.
		await authorPage.goto(`${APP_URL}/combats/${PUBLIC_FIGHT_GRANGE_ID}`);
		const authorPending = authorPage.locator('.timestamp-pending');
		await expect(authorPending).toContainText('Propositions à valider (2)');
		await expect(authorPending).toContainText('Tour clé');
		await expect(authorPending).toContainText('À refuser');
		await authorPending.locator('.timestamp-item', { hasText: 'Tour clé' }).getByRole('button', { name: 'Valider' }).click();
		await expect(authorPage.getByText('Timecode validé.')).toBeVisible();
		await authorPending
			.locator('.timestamp-item', { hasText: 'À refuser' })
			.getByRole('button', { name: /Refuser la proposition/ })
			.click();
		await expect(authorPage.getByText('Proposition refusée.')).toBeVisible();
		expect(mock.state.timestamps.find((marker) => marker.id === ownProposal.id)).toMatchObject({ status: 'approved', approved_by: PUBLIC_AUTHOR_ID });
		expect(mock.state.timestamps.some((marker) => marker.fight_id === PUBLIC_FIGHT_GRANGE_ID && marker.label === 'À refuser')).toBe(false);

		// B recharge les droits et la visibilité après validation.
		await memberPage.reload();
		await expect(memberPage.locator('.timestamp-groups')).toContainText('Tour clé');
		await expect(memberPage.locator('.timestamp-pending')).toHaveCount(0);

		// A n’est pas membre de l’équipe : l’administration reste fermée.
		const nonStaffAdmin = await authorPage.goto(`${APP_URL}/administration`);
		expect(nonStaffAdmin?.status()).toBe(403);

		// B devient modérateur restreint : onglets limités, traitement du signalement.
		mock.state.moderatorUsers = [PUBLIC_SOLO_AUTHOR_ID];
		await memberPage.goto(`${APP_URL}/administration?tab=reports`);
		await expect(memberPage.getByRole('tab', { name: /Publications/ })).toBeVisible();
		await expect(memberPage.getByRole('tab', { name: /Signalements/ })).toBeVisible();
		await expect(memberPage.getByRole('tab', { name: /Utilisateurs/ })).toBeVisible();
		await expect(memberPage.getByRole('tab', { name: /Retraits/ })).toBeVisible();
		await expect(memberPage.getByRole('tab', { name: 'Catalogue' })).toHaveCount(0);
		await expect(memberPage.getByRole('tab', { name: /Journal/ })).toHaveCount(0);
		await expect(memberPage.getByRole('tab', { name: 'Site' })).toHaveCount(0);
		const reportRow = memberPage.locator('article.admin-row', { hasText: 'Cible : Combat' }).first();
		await expect(reportRow).toBeVisible();
		await reportRow.getByRole('button', { name: 'Marquer traité' }).click();
		await expect(memberPage.locator('.notice').filter({ hasText: 'Signalement marqué comme traité' })).toBeVisible();
		expect(mock.state.reports[0].status).toBe('resolved');

		// Masquage puis rétablissement vérifiés depuis la session de A.
		const publicationRow = () => memberPage.locator('.fight-row', { hasText: 'Grange du Tournesol Affamé' }).filter({ hasText: 'Yatomi' });
		await memberPage.goto(`${APP_URL}/administration?tab=publications`);
		await expect(publicationRow()).toBeVisible();
		await publicationRow().getByRole('button', { name: 'Masquer' }).click();
		await expect(memberPage.locator('.notice').filter({ hasText: 'Publication masquée' })).toBeVisible();
		const hidden = await authorPage.goto(`${APP_URL}/combats/${PUBLIC_FIGHT_GRANGE_ID}`);
		expect(hidden?.status()).toBe(404);
		await memberPage.goto(`${APP_URL}/administration?tab=publications`);
		await publicationRow().getByRole('button', { name: 'Publier' }).click();
		await expect(memberPage.locator('.notice').filter({ hasText: 'Publication remise en ligne' })).toBeVisible();
		await authorPage.goto(`${APP_URL}/combats/${PUBLIC_FIGHT_GRANGE_ID}`);
		await expect(authorPage.getByRole('heading', { level: 1, name: 'Grange du Tournesol Affamé' })).toBeVisible();

		// Suspension de A par B, effet immédiat dans la session de A, puis levée.
		await memberPage.goto(`${APP_URL}/administration?tab=users`);
		const authorRow = memberPage.locator('article.admin-row', { hasText: PUBLIC_AUTHOR_ID });
		await expect(authorRow).toBeVisible();
		await authorRow.locator('summary', { hasText: 'Suspendre' }).click();
		await authorRow.getByLabel('Motif de la suspension pour Yatomi').fill('Suspension de test phase D');
		await authorRow.locator('select[name="days"]').selectOption('3');
		await authorRow.getByRole('button', { name: 'Suspendre temporairement' }).click();
		await expect(memberPage.locator('.notice').filter({ hasText: 'Compte suspendu pour 3 jours' })).toBeVisible();
		expect(mock.state.bannedUsers.some((entry) => entry.user_id === PUBLIC_AUTHOR_ID)).toBe(true);

		await authorPage.goto(`${APP_URL}/compte`);
		await expect(authorPage.getByRole('alert').filter({ hasText: 'Ton compte est suspendu' })).toBeVisible();
		await expect(authorPage.locator('.sanction-item')).toContainText('Suspension de test phase D');
		const blockedPublication = await authorPage.request.post(`${APP_URL}/combats/${PUBLIC_FIGHT_GRANGE_ID}?/timestamp`, {
			form: { title: 'Test', label: 'Bloqué', timecode: '1:00' },
			headers: { origin: APP_URL }
		});
		expect(blockedPublication.status()).toBe(403);

		await memberPage.goto(`${APP_URL}/administration?tab=users`);
		await memberPage.locator('article.admin-row', { hasText: PUBLIC_AUTHOR_ID }).getByRole('button', { name: 'Réactiver' }).click();
		await expect(memberPage.locator('.notice').filter({ hasText: 'Suspension levée' })).toBeVisible();
		expect(mock.state.bannedUsers.some((entry) => entry.user_id === PUBLIC_AUTHOR_ID)).toBe(false);
		await authorPage.reload();
		await expect(authorPage.getByRole('alert').filter({ hasText: 'Ton compte est suspendu' })).toHaveCount(0);
		await expect(authorPage.locator('.sanction-item', { hasText: 'Suspension de test phase D' })).toContainText('Levée');

		// Suppression du compte de A : l’ancienne session est révoquée, celle de B reste isolée.
		await authorPage.goto(`${APP_URL}/compte`);
		await authorPage.locator('input[name="confirmation"]').fill('SUPPRIMER');
		authorPage.once('dialog', (dialog) => dialog.accept());
		await authorPage.getByRole('button', { name: 'Supprimer définitivement mon compte' }).click();
		await expect(authorPage).toHaveURL(`${APP_URL}/`);
		await authorPage.goto(`${APP_URL}/compte`);
		await expect(authorPage).toHaveURL(`${APP_URL}/connexion`);

		await memberPage.goto(`${APP_URL}/compte`);
		await expect(memberPage).toHaveURL(`${APP_URL}/compte`);
		await expect(memberPage.getByLabel('Pseudo public')).toHaveValue('Soliste E2E');
		const memberExport = await memberPage.request.get(`${APP_URL}/compte/export`);
		expect(memberExport.status()).toBe(200);
		const memberData = await memberExport.json();
		expect(memberData.account.id).toBe(PUBLIC_SOLO_AUTHOR_ID);
		expect(memberData.favorites).toEqual([expect.objectContaining({ fight_id: PUBLIC_FIGHT_GRANGE_ID })]);

		// Réinscription de A : nouvel identifiant, aucune donnée de l’ancien compte ni de B.
		await authorPage.goto(`${APP_URL}/connexion`);
		await continueWithDiscord(authorPage);
		await expect(authorPage).toHaveURL(`${APP_URL}/compte`);
		const newExport = await authorPage.request.get(`${APP_URL}/compte/export`);
		expect(newExport.status()).toBe(200);
		const newData = await newExport.json();
		expect(newData.account.id).not.toBe(PUBLIC_AUTHOR_ID);
		expect(newData.account.id).not.toBe(PUBLIC_SOLO_AUTHOR_ID);
		expect(newData.publications).toHaveLength(0);
		expect(newData.favorites).toEqual([]);
		await expectAccessible(authorPage, '/compte nouveau compte');

		await authorContext.close();
		await memberContext.close();
	});
});
