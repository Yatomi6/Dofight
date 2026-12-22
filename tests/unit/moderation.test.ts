import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { REPORT_REASONS, REPORT_TARGET_TYPES, legacyReportReason, reportReasonLabel, reportReasonValues, reportTargetLabel } from '../../src/lib/reports.js';
import { REMOVAL_TARGET_TYPES, isReportRemovable, readRemovalRequestForm, removalStatusLabel, removalTargetLabel, sanctionKindLabel } from '../../src/lib/moderation.js';
import { externalDomain, isSafeExternalUrl } from '../../src/lib/externalLink.js';
import { RECORD_RULES_VERSION, TERMS_REMOVAL_RETENTION, TERMS_UPDATED_LABEL, TERMS_VERSION } from '../../src/lib/legal.js';

function removalForm(values: Record<string, string>) {
	const form = new FormData();
	for (const [key, value] of Object.entries(values)) form.append(key, value);
	return form;
}

const validRemoval = {
	requesterName: 'Alice Martin',
	requesterEmail: 'alice@example.test',
	targetType: 'profile',
	targetUrl: 'https://dofight.test/auteurs/123',
	targetLabel: 'Profil concerné',
	message: 'Demande de retrait pour un profil qui me concerne directement.'
};

describe('modération : demandes de retrait et signalements', () => {
	it('valide une demande de retrait complète et normalise les champs', () => {
		const parsed = readRemovalRequestForm(removalForm({ ...validRemoval, requesterName: '  Alice Martin  ', requesterEmail: ' alice@example.test ' }));
		expect(parsed.success).toBe(true);
		if (!parsed.success) return;
		expect(parsed.data).toMatchObject({ requester_name: 'Alice Martin', requester_email: 'alice@example.test', target_type: 'profile' });
		const fight = readRemovalRequestForm(removalForm({ ...validRemoval, targetType: 'fight', targetUrl: '', targetLabel: '' }));
		expect(fight.success).toBe(true);
		const other = readRemovalRequestForm(removalForm({ ...validRemoval, targetType: 'other', targetUrl: '', targetLabel: 'Profil' }));
		expect(other.success).toBe(true);
	});

	it('refuse les demandes incomplètes, dangereuses ou hors limites', () => {
		expect(readRemovalRequestForm(removalForm({ ...validRemoval, requesterName: 'A' })).success).toBe(false);
		expect(readRemovalRequestForm(removalForm({ ...validRemoval, requesterEmail: 'pas-un-email' })).success).toBe(false);
		expect(readRemovalRequestForm(removalForm({ ...validRemoval, targetType: 'inconnu' })).success).toBe(false);
		expect(readRemovalRequestForm(removalForm({ ...validRemoval, targetUrl: 'javascript:alert(1)' })).success).toBe(false);
		expect(readRemovalRequestForm(removalForm({ ...validRemoval, targetType: 'profile', targetUrl: '', targetLabel: '' })).success).toBe(false);
		expect(readRemovalRequestForm(removalForm({ ...validRemoval, targetType: 'other', targetUrl: '', targetLabel: '' })).success).toBe(false);
		expect(readRemovalRequestForm(removalForm({ ...validRemoval, message: 'trop court' })).success).toBe(false);
		expect(readRemovalRequestForm(removalForm({ ...validRemoval, message: 'x'.repeat(2001) })).success).toBe(false);
	});

	it('expose les 13 motifs, les cibles et les libellés de modération', () => {
		expect(REPORT_REASONS).toHaveLength(13);
		expect(new Set(reportReasonValues).size).toBe(13);
		expect(REPORT_TARGET_TYPES.map((target) => target.value)).toEqual(['fight', 'record', 'screenshot', 'timestamp', 'profile', 'guide_entry']);
		expect(reportReasonLabel('record_conteste')).toContain('Record contesté');
		expect(reportReasonLabel('insulte')).toBe('Insulte ou harcèlement');
		expect(reportReasonLabel('erreur')).toBe('Erreur ou information trompeuse');
		expect(reportReasonLabel('inconnu')).toBe('inconnu');
		expect(reportTargetLabel('profile')).toBe('Profil');
		expect(reportTargetLabel('inconnu')).toBe('inconnu');
		expect(new Set(REMOVAL_TARGET_TYPES.map((target) => target.value)).size).toBe(7);
		expect(removalTargetLabel('record')).toBe('Record ou performance');
		expect(removalTargetLabel('inconnu')).toBe('Contenu');
		expect(removalStatusLabel('open')).toBe('À traiter');
		expect(removalStatusLabel('resolved')).toBe('Traitée');
		expect(removalStatusLabel('dismissed')).toBe('Rejetée');
		expect(sanctionKindLabel('warning')).toBe('Avertissement');
		expect(sanctionKindLabel('suspension')).toBe('Suspension');
		expect(isReportRemovable('profile')).toBe(true);
		expect(isReportRemovable('fight')).toBe(true);
		expect(isReportRemovable('guide_entry')).toBe(true);
		expect(isReportRemovable('timestamp')).toBe(true);
	});

	it('conserve une correspondance valide avec l’ancienne colonne reason', () => {
		const allowed = new Set(['spam', 'insulte', 'contenu_illegal', 'erreur', 'autre']);
		for (const reason of reportReasonValues) {
			expect(allowed.has(legacyReportReason(reason))).toBe(true);
		}
		expect(legacyReportReason('erreur_donnees')).toBe('erreur');
		expect(legacyReportReason('contenu_obsolete')).toBe('erreur');
		expect(legacyReportReason('record_conteste')).toBe('erreur');
		expect(legacyReportReason('contenu_inapproprie')).toBe('insulte');
		expect(legacyReportReason('harcelement')).toBe('insulte');
		expect(legacyReportReason('usurpation')).toBe('insulte');
		expect(legacyReportReason('lien_dangereux')).toBe('contenu_illegal');
		expect(legacyReportReason('contenu_illegal')).toBe('contenu_illegal');
		expect(legacyReportReason('spam')).toBe('spam');
		expect(legacyReportReason('vie_privee')).toBe('autre');
	});
});

describe('liens externes et versions juridiques', () => {
	it('bloque les raccourcisseurs, localhost et les schémas dangereux', () => {
		for (const url of ['https://bit.ly/abc', 'https://s.bit.ly/abc', 'https://tinyurl.com/x', 'https://t.co/x', 'http://localhost:3000/test', 'javascript:alert(1)', 'ftp://example.test/f', 'https://user:pass@example.test/']) {
			expect(isSafeExternalUrl(url)).toBe(false);
			expect(externalDomain(url)).toBe('');
		}
		expect(isSafeExternalUrl('https://www.youtube.com/watch?v=abc12345')).toBe(true);
		expect(externalDomain('https://exemple.test/page')).toBe('exemple.test');
		expect(isSafeExternalUrl('https://exemple.test/bit.ly')).toBe(true);
		expect(isSafeExternalUrl('https://notbit.ly.example.test/')).toBe(true);
	});

	it('expose des versions datées et des durées de conservation cohérentes', () => {
		expect(TERMS_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}$/);
		expect(RECORD_RULES_VERSION).toBe(TERMS_VERSION);
		expect(TERMS_UPDATED_LABEL).toContain('2026');
		expect(TERMS_REMOVAL_RETENTION).toContain('6 mois');
		expect(TERMS_REMOVAL_RETENTION).toContain('12 mois');
	});

	it('aligne la page des règles des records sur les RPC de badges', () => {
		const page = readFileSync(new URL('../../src/routes/regles-records/+page.svelte', import.meta.url), 'utf8');
		expect(page).toContain('Badges par classe (solo uniquement)');
		expect(page).toContain('Niveau le plus bas solo');
		expect(page).toContain('Moins de tours en groupe');
		expect(page).toContain('quelle que soit la version du jeu');
		expect(page).not.toContain('Premier donjon');
		expect(page).not.toContain('même version de jeu');
	});
});
