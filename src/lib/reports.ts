export const REPORT_REASONS = [
	{ value: 'erreur_donnees', label: 'Erreur dans les données (niveau, tours, durée, composition…)' },
	{ value: 'contenu_obsolete', label: 'Contenu obsolète, vidéo supprimée ou privée' },
	{ value: 'record_conteste', label: 'Record contesté ou performance invérifiable' },
	{ value: 'hors_sujet', label: 'Contenu sans rapport avec le combat' },
	{ value: 'contenu_inapproprie', label: 'Contenu inapproprié' },
	{ value: 'spam', label: 'Spam ou publicité' },
	{ value: 'harcelement', label: 'Insulte ou harcèlement' },
	{ value: 'usurpation', label: 'Usurpation d’identité ou faux compte' },
	{ value: 'vie_privee', label: 'Atteinte à la vie privée ou données personnelles' },
	{ value: 'droits_auteur', label: 'Droits d’auteur ou contenu utilisé sans autorisation' },
	{ value: 'lien_dangereux', label: 'Lien dangereux, trompeur ou raccourci non fiable' },
	{ value: 'contenu_illegal', label: 'Contenu illégal' },
	{ value: 'autre', label: 'Autre' }
] as const;

export const REPORT_TARGET_TYPES = [
	{ value: 'fight', label: 'Combat' },
	{ value: 'record', label: 'Record ou performance' },
	{ value: 'screenshot', label: 'Capture d’écran' },
	{ value: 'timestamp', label: 'Timecode' },
	{ value: 'profile', label: 'Profil' },
	{ value: 'guide_entry', label: 'Contribution de guide' }
] as const;

export type ReportTargetType = (typeof REPORT_TARGET_TYPES)[number]['value'];
export const reportTargetTypeValues = REPORT_TARGET_TYPES.map((target) => target.value) as [ReportTargetType, ...ReportTargetType[]];

// Miroir du trigger SQL limit_fight_reports (20 signalements par utilisateur et par 24 h).
export { MAX_REPORTS_PER_DAY } from './limits.js';

export type ReportReason = (typeof REPORT_REASONS)[number]['value'];
export const reportReasonValues = REPORT_REASONS.map((reason) => reason.value) as [ReportReason, ...ReportReason[]];

const reportReasonLabels: Record<string, string> = Object.fromEntries(REPORT_REASONS.map((reason) => [reason.value, reason.label]));
reportReasonLabels.insulte = 'Insulte ou harcèlement';
reportReasonLabels.erreur = 'Erreur ou information trompeuse';

export const REPORT_TARGET_LABELS: Record<string, string> = Object.fromEntries(REPORT_TARGET_TYPES.map((target) => [target.value, target.label]));

export function reportReasonLabel(value: string) {
	return reportReasonLabels[value] ?? value;
}

export function reportTargetLabel(value: string) {
	return REPORT_TARGET_LABELS[value] ?? value;
}

// Correspondance avec l'ancienne colonne `reason` (contrainte historique conservée en base).
export function legacyReportReason(reason: ReportReason): 'spam' | 'insulte' | 'contenu_illegal' | 'erreur' | 'autre' {
	if (reason === 'erreur_donnees' || reason === 'contenu_obsolete' || reason === 'record_conteste') return 'erreur';
	if (reason === 'contenu_inapproprie' || reason === 'harcelement' || reason === 'usurpation') return 'insulte';
	if (reason === 'spam' || reason === 'contenu_illegal' || reason === 'lien_dangereux') return reason === 'lien_dangereux' ? 'contenu_illegal' : reason;
	return 'autre';
}
