export const REPORT_REASONS = [
	{ value: 'erreur_donnees', label: 'Erreur dans les données (niveau, tours, durée, composition…)' },
	{ value: 'hors_sujet', label: 'Contenu sans rapport avec le combat' },
	{ value: 'contenu_inapproprie', label: 'Contenu inapproprié' },
	{ value: 'spam', label: 'Spam ou publicité' },
	{ value: 'harcelement', label: 'Insulte ou harcèlement' },
	{ value: 'contenu_illegal', label: 'Contenu illégal' },
	{ value: 'autre', label: 'Autre' }
] as const;

// Miroir du trigger SQL limit_fight_reports (20 signalements par utilisateur et par 24 h).
export { MAX_REPORTS_PER_DAY } from './limits.js';

export type ReportReason = (typeof REPORT_REASONS)[number]['value'];
export const reportReasonValues = REPORT_REASONS.map((reason) => reason.value) as [ReportReason, ...ReportReason[]];

const reportReasonLabels: Record<string, string> = Object.fromEntries(REPORT_REASONS.map((reason) => [reason.value, reason.label]));
reportReasonLabels.insulte = 'Insulte ou harcèlement';
reportReasonLabels.erreur = 'Erreur ou information trompeuse';

export function reportReasonLabel(value: string) {
	return reportReasonLabels[value] ?? value;
}

// Correspondance avec l'ancienne colonne `reason` (contrainte historique conservée en base).
export function legacyReportReason(reason: ReportReason): 'spam' | 'insulte' | 'contenu_illegal' | 'erreur' | 'autre' {
	if (reason === 'erreur_donnees') return 'erreur';
	if (reason === 'contenu_inapproprie' || reason === 'harcelement') return 'insulte';
	if (reason === 'spam' || reason === 'contenu_illegal') return reason;
	return 'autre';
}
