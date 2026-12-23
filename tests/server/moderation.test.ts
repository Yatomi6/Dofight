import { describe, expect, it } from 'vitest';
import { fetchOpenReport, moderationErrorMessage, submitRemovalRequest, submitReport } from '../../src/lib/server/moderation.js';
import { createSupabaseMock } from './testSupabase.js';

const USER = { id: '11111111-1111-4111-8111-111111111111' };
const SCREENSHOT = '22222222-2222-4222-8222-222222222222';
const TIMESTAMP = '33333333-3333-4333-8333-333333333333';
const GUIDE_ENTRY = '44444444-4444-4444-8444-444444444444';
const FIGHT_ID = 'combat-grange';

function locals(supabase: unknown, user: { id: string } | null = USER) {
	return { supabase, getUser: async () => user } as never;
}

function removalForm(values: Record<string, string> = {}) {
	const form = new FormData();
	const defaults: Record<string, string> = {
		requesterName: 'Alice Martin',
		requesterEmail: 'alice@example.test',
		targetType: 'profile',
		targetUrl: 'https://dofight.test/auteurs/123',
		targetLabel: 'Profil',
		message: 'Demande de retrait pour un profil qui me concerne directement.'
	};
	for (const [key, value] of Object.entries({ ...defaults, ...values })) form.append(key, value);
	return form;
}

describe('signalements multi-cibles côté serveur', () => {
	it('refuse un visiteur, des motifs vides ou une cible invalide', async () => {
		const mock = createSupabaseMock();
		await expect(submitReport(locals(mock.supabase, null), { targetType: 'fight', targetId: FIGHT_ID, reasons: ['spam'], message: '' })).resolves.toMatchObject({
			ok: false,
			status: 401
		});
		await expect(submitReport(locals(mock.supabase), { targetType: 'fight', targetId: FIGHT_ID, reasons: [], message: '' })).resolves.toMatchObject({
			ok: false,
			status: 400
		});
		await expect(submitReport(locals(mock.supabase), { targetType: 'inconnu', targetId: FIGHT_ID, reasons: ['spam'], message: '' })).resolves.toMatchObject({
			ok: false,
			status: 400
		});
		await expect(submitReport(locals(mock.supabase), { targetType: 'screenshot', targetId: 'pas-uuid', reasons: ['spam'], message: '' })).resolves.toMatchObject({
			ok: false,
			status: 400
		});
		expect(mock.queries).toHaveLength(0);
	});

	it('enregistre un signalement de record contesté sur un combat publié', async () => {
		const mock = createSupabaseMock({
			table: (table) => {
				if (table === 'fights') return { data: { id: FIGHT_ID, published: true, encounters: { title: 'Grange du Tournesol Affamé' } }, error: null };
				return { data: null, error: null };
			}
		});
		const result = await submitReport(locals(mock.supabase), {
			targetType: 'record',
			targetId: FIGHT_ID,
			expectedFightId: FIGHT_ID,
			reasons: ['record_conteste', 'lien_dangereux'],
			message: '  Temps suspect.  '
		});
		expect(result).toEqual({ ok: true, message: 'Signalement envoyé. Merci, la modération va le vérifier.' });
		const inserted = mock.queries.find((query) => query.table === 'fight_reports')?.inserted[0];
		expect(inserted).toMatchObject({
			fight_id: FIGHT_ID,
			target_type: 'record',
			target_id: FIGHT_ID,
			target_label: 'Record ou performance — Grange du Tournesol Affamé',
			reporter_id: USER.id,
			reason: 'erreur',
			reasons: ['record_conteste', 'lien_dangereux'],
			message: 'Temps suspect.'
		});
	});

	it('refuse un combat non publié ou une cible attendue différente', async () => {
		const hidden = createSupabaseMock({ table: (table) => (table === 'fights' ? { data: { id: FIGHT_ID, published: false, encounters: { title: 'Donjon' } }, error: null } : { data: null, error: null }) });
		await expect(submitReport(locals(hidden.supabase), { targetType: 'fight', targetId: FIGHT_ID, reasons: ['spam'], message: '' })).resolves.toMatchObject({ ok: false, status: 404 });
		const mismatch = createSupabaseMock({ table: (table) => (table === 'fights' ? { data: { id: FIGHT_ID, published: true }, error: null } : { data: null, error: null }) });
		await expect(submitReport(locals(mismatch.supabase), { targetType: 'fight', targetId: FIGHT_ID, expectedFightId: 'autre-combat', reasons: ['spam'], message: '' })).resolves.toMatchObject({ ok: false, status: 400 });
		const failure = createSupabaseMock({ table: () => ({ data: null, error: { message: 'boom' } }) });
		await expect(submitReport(locals(failure.supabase), { targetType: 'fight', targetId: FIGHT_ID, reasons: ['spam'], message: '' })).resolves.toMatchObject({ ok: false, status: 503 });
	});

	it('enregistre captures, timecodes, profils et contributions de guide avec leur libellé', async () => {
		const mock = createSupabaseMock({
			table: (table) => {
				if (table === 'fight_screenshots') return { data: { id: SCREENSHOT, fight_id: FIGHT_ID, caption: 'Stuff' }, error: null };
				if (table === 'fight_timestamps') return { data: { id: TIMESTAMP, fight_id: FIGHT_ID, seconds: 90, label: 'Tour 1' }, error: null };
				if (table === 'profiles') return { data: { id: '55555555-5555-4555-8555-555555555555', display_name: 'Auteur' }, error: null };
				if (table === 'guide_entries') return { data: { id: GUIDE_ENTRY, target_type: 'dungeon', target_id: 'grange', title: 'Astuce boss' }, error: null };
				return { data: null, error: null };
			}
		});
		const context = locals(mock.supabase);
		const screenshot = await submitReport(context, { targetType: 'screenshot', targetId: SCREENSHOT, expectedFightId: FIGHT_ID, reasons: ['contenu_inapproprie'], message: '' });
		expect(screenshot.ok).toBe(true);
		const timestamp = await submitReport(context, { targetType: 'timestamp', targetId: TIMESTAMP, expectedFightId: FIGHT_ID, reasons: ['erreur_donnees'], message: '' });
		expect(timestamp.ok).toBe(true);
		const profile = await submitReport(context, {
			targetType: 'profile',
			targetId: '55555555-5555-4555-8555-555555555555',
			expectedProfileId: '55555555-5555-4555-8555-555555555555',
			reasons: ['usurpation'],
			message: ''
		});
		expect(profile.ok).toBe(true);
		const guide = await submitReport(context, {
			targetType: 'guide_entry',
			targetId: GUIDE_ENTRY,
			expectedGuideTarget: { type: 'dungeon', id: 'grange' },
			reasons: ['contenu_obsolete'],
			message: ''
		});
		expect(guide.ok).toBe(true);
		const rows = mock.queries.filter((query) => query.table === 'fight_reports').map((query) => query.inserted[0] as Record<string, unknown>);
		expect(rows).toHaveLength(4);
		expect(rows[0]).toMatchObject({ target_type: 'screenshot', fight_id: FIGHT_ID, target_label: 'Capture d’écran — Stuff' });
		expect(rows[1]).toMatchObject({ target_type: 'timestamp', fight_id: FIGHT_ID, target_label: 'Timecode 1:30 — Tour 1' });
		expect(rows[2]).toMatchObject({ target_type: 'profile', fight_id: null, target_label: 'Profil de Auteur' });
		expect(rows[3]).toMatchObject({ target_type: 'guide_entry', fight_id: null, target_label: 'Contribution de guide — Astuce boss' });
		await expect(submitReport(context, { targetType: 'guide_entry', targetId: GUIDE_ENTRY, expectedGuideTarget: { type: 'class', id: 'cra' }, reasons: ['spam'], message: '' })).resolves.toMatchObject({ ok: false, status: 404 });
		await expect(submitReport(context, { targetType: 'screenshot', targetId: SCREENSHOT, expectedFightId: 'autre-combat', reasons: ['spam'], message: '' })).resolves.toMatchObject({ ok: false, status: 400 });
	});

	it('traduit les erreurs de la base en messages clairs', async () => {
		const cases: [{ code?: string; message: string }, number, string][] = [
			[{ code: '23505', message: 'duplicate key' }, 409, 'Tu as déjà signalé ce contenu.'],
			[{ message: 'RATE_DAILY' }, 429, 'Limite de 20 signalements atteinte pour aujourd’hui.'],
			[{ message: 'BANNED' }, 403, 'Ton compte est suspendu.'],
			[{ message: 'TARGET_NOT_FOUND' }, 404, 'Contenu introuvable.'],
			[{ message: 'INVALID_TARGET' }, 400, 'Cible de signalement invalide.'],
			[{ message: 'AUTH_REQUIRED' }, 401, 'Connecte-toi pour envoyer un signalement.'],
			[{ message: 'boom' }, 503, 'Impossible d’envoyer le signalement. Réessaie plus tard.']
		];
		for (const [failure, status, message] of cases) {
			const mock = createSupabaseMock({
				table: (table) => (table === 'fights' ? { data: { id: FIGHT_ID, published: true }, error: null } : { data: null, error: failure })
			});
			const result = await submitReport(locals(mock.supabase), { targetType: 'fight', targetId: FIGHT_ID, reasons: ['spam'], message: '' });
			expect(result).toEqual({ ok: false, status, message });
		}
	});
});

describe('demandes de retrait sans compte côté serveur', () => {
	it('valide le formulaire avant tout appel réseau', async () => {
		const mock = createSupabaseMock();
		const result = await submitRemovalRequest(locals(mock.supabase, null), removalForm({ requesterEmail: 'pas-un-email' }));
		expect(result).toMatchObject({ ok: false, status: 400 });
		expect(mock.rpcCalls).toHaveLength(0);
		const missing = await submitRemovalRequest({ supabase: null, getUser: async () => null } as never, removalForm());
		expect(missing).toMatchObject({ ok: false, status: 503 });
	});

	it('transmet la demande à la RPC et confirme sans créer de compte', async () => {
		const mock = createSupabaseMock({ rpc: () => ({ data: 'uuid-demande', error: null }) });
		const result = await submitRemovalRequest(locals(mock.supabase, null), removalForm({ requesterEmail: ' ALICE@example.test ' }));
		expect(result).toEqual({ ok: true, message: 'Demande de retrait enregistrée. La modération répondra à l’adresse indiquée.' });
		expect(mock.rpcCalls).toEqual([
			{
				name: 'submit_removal_request',
				args: {
					p_requester_name: 'Alice Martin',
					p_requester_email: 'ALICE@example.test',
					p_target_type: 'profile',
					p_target_url: 'https://dofight.test/auteurs/123',
					p_target_label: 'Profil',
					p_message: 'Demande de retrait pour un profil qui me concerne directement.'
				}
			}
		]);
	});

	it('traduit les refus de la RPC', async () => {
		const cases: [string, number, string][] = [
			['INVALID_NAME', 400, 'Indique ton nom (2 à 80 caractères).'],
			['INVALID_EMAIL', 400, 'Indique une adresse e-mail valide.'],
			['INVALID_TARGET', 400, 'Vérifie le type de contenu et le lien.'],
			['INVALID_URL', 400, 'Le lien doit commencer par http:// ou https://.'],
			['INVALID_MESSAGE', 400, 'Décris la demande en 20 à 2000 caractères.'],
			['RATE_DAILY', 429, 'Trop de demandes ont été envoyées pour cette adresse. Réessaie demain.'],
			['boom', 503, 'Impossible d’enregistrer la demande. Réessaie plus tard.']
		];
		for (const [message, status, expected] of cases) {
			const mock = createSupabaseMock({ rpc: () => ({ data: null, error: { message } }) });
			const result = await submitRemovalRequest(locals(mock.supabase, null), removalForm());
			expect(result).toEqual({ ok: false, status, message: expected });
		}
	});
});

describe('outils de modération', () => {
	it('traduit les erreurs des RPC de modération', () => {
		expect(moderationErrorMessage({ message: 'SELF_MODERATION' }, 'x')).toContain('ton propre compte');
		expect(moderationErrorMessage({ message: 'INVALID_REASON' }, 'x')).toContain('3 à 500');
		expect(moderationErrorMessage({ message: 'INVALID_DURATION' }, 'x')).toContain('1 et 365 jours');
		expect(moderationErrorMessage({ message: 'INVALID_USER' }, 'x')).toBe('Compte invalide.');
		expect(moderationErrorMessage({ message: 'NOT_FOUND' }, 'x')).toBe('Le contenu ou le compte est introuvable.');
		expect(moderationErrorMessage({ message: 'NOT_SUSPENDED' }, 'x')).toBe('Ce compte n’a pas de suspension active.');
		expect(moderationErrorMessage({ message: 'FORBIDDEN' }, 'x')).toBe('Action non autorisée pour ce rôle ou cette cible.');
		expect(moderationErrorMessage({ message: 'BANNED' }, 'x')).toBe('Ton compte est suspendu.');
		expect(moderationErrorMessage({ message: 'AUTH_REQUIRED' }, 'x')).toBe('Connecte-toi pour continuer.');
		expect(moderationErrorMessage({ message: 'boom' }, 'Repli')).toBe('Repli');
	});

	it('lit un signalement ouvert ou renvoie une erreur de service', async () => {
		const row = { id: 'signal-1', target_type: 'profile', target_id: 'profil-1', target_label: 'Profil', fight_id: null, status: 'open' };
		const ok = createSupabaseMock({ table: () => ({ data: row, error: null }) });
		await expect(fetchOpenReport(ok.supabase, 'signal-1')).resolves.toEqual({ error: false, report: row });
		const missing = createSupabaseMock({ table: () => ({ data: null, error: null }) });
		await expect(fetchOpenReport(missing.supabase, 'signal-1')).resolves.toEqual({ error: false, report: null });
		const failure = createSupabaseMock({ table: () => ({ data: null, error: { message: 'boom' } }) });
		await expect(fetchOpenReport(failure.supabase, 'signal-1')).resolves.toEqual({ error: true });
	});
});
