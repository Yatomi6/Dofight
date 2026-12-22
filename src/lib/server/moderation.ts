import { z } from 'zod';
import { formatTimecode } from '../markdown.js';
import { REPORT_REASONS, MAX_REPORTS_PER_DAY, legacyReportReason, reportReasonValues, reportTargetTypeValues, type ReportReason } from '../reports.js';
import { readRemovalRequestForm } from '../moderation.js';
import type { GuideTargetType } from '../guides.js';

type Supabase = NonNullable<App.Locals['supabase']>;

export type ActionResult = { ok: true; message: string } | { ok: false; status: number; message: string };

const uuidSchema = z.uuid();

const reportSchema = z.object({
	reasons: z.array(z.enum(reportReasonValues)).min(1).max(REPORT_REASONS.length),
	message: z.string().trim().max(1000).default('')
});

function first<T>(value: T | T[] | null | undefined): T | undefined {
	return Array.isArray(value) ? value[0] : (value ?? undefined);
}

export type ReportTarget = {
	targetType: string;
	targetId: string;
	reasons: string[];
	message: string;
	expectedFightId?: string;
	expectedProfileId?: string;
	expectedGuideTarget?: { type: GuideTargetType; id: string };
};

export async function submitReport(locals: App.Locals, input: ReportTarget): Promise<ActionResult> {
	const user = await locals.getUser();
	const supabase = locals.supabase;
	if (!user || !supabase) return { ok: false, status: 401, message: 'Connecte-toi pour envoyer un signalement.' };
	const parsed = reportSchema.safeParse({
		reasons: [...new Set(input.reasons.map((value) => String(value)))],
		message: input.message
	});
	if (!parsed.success) {
		return { ok: false, status: 400, message: 'Choisis au moins un motif et limite ton message à 1000 caractères.' };
	}
	const parsedTargetType = z.enum(reportTargetTypeValues).safeParse(input.targetType);
	if (!parsedTargetType.success) return { ok: false, status: 400, message: 'Cible de signalement invalide.' };
	const targetType = parsedTargetType.data;
	const targetId = input.targetId.trim();
	if (!targetId) return { ok: false, status: 400, message: 'Cible de signalement invalide.' };
	let fightId: string | null = null;
	let targetLabel = '';
	const failService = (): ActionResult => ({ ok: false, status: 503, message: 'Impossible de vérifier le contenu signalé. Réessaie plus tard.' });

	if (targetType === 'fight' || targetType === 'record') {
		if (input.expectedFightId && targetId !== input.expectedFightId) return { ok: false, status: 400, message: 'Cible de signalement invalide.' };
		const result = await supabase.from('fights').select('id,published,encounters(title)').eq('id', targetId).maybeSingle();
		if (result.error) return failService();
		const fight = result.data as { id?: string; published?: boolean; encounters?: unknown } | null;
		if (!fight?.id || !fight.published) return { ok: false, status: 404, message: 'Contenu introuvable.' };
		const encounter = first(fight.encounters as { title?: string } | { title?: string }[] | undefined);
		const title = encounter?.title ?? 'Combat';
		fightId = fight.id;
		targetLabel = targetType === 'record' ? `Record ou performance — ${title}` : title;
	} else if (targetType === 'screenshot') {
		if (!uuidSchema.safeParse(targetId).success) return { ok: false, status: 400, message: 'Cible de signalement invalide.' };
		const result = await supabase.from('fight_screenshots').select('id,fight_id,kind,caption').eq('id', targetId).maybeSingle();
		if (result.error) return failService();
		const row = result.data as { id?: string; fight_id?: string; caption?: string | null } | null;
		if (!row?.id || !row.fight_id) return { ok: false, status: 404, message: 'Contenu introuvable.' };
		if (input.expectedFightId && row.fight_id !== input.expectedFightId) return { ok: false, status: 400, message: 'Cible de signalement invalide.' };
		fightId = row.fight_id;
		targetLabel = 'Capture d’écran' + (row.caption ? ` — ${row.caption}` : '');
	} else if (targetType === 'timestamp') {
		if (!uuidSchema.safeParse(targetId).success) return { ok: false, status: 400, message: 'Cible de signalement invalide.' };
		const result = await supabase.from('fight_timestamps').select('id,fight_id,seconds,label').eq('id', targetId).maybeSingle();
		if (result.error) return failService();
		const row = result.data as { id?: string; fight_id?: string; seconds?: number; label?: string } | null;
		if (!row?.id || !row.fight_id) return { ok: false, status: 404, message: 'Contenu introuvable.' };
		if (input.expectedFightId && row.fight_id !== input.expectedFightId) return { ok: false, status: 400, message: 'Cible de signalement invalide.' };
		fightId = row.fight_id;
		targetLabel = `Timecode ${formatTimecode(Number(row.seconds ?? 0))} — ${row.label ?? ''}`;
	} else if (targetType === 'profile') {
		if (!uuidSchema.safeParse(targetId).success) return { ok: false, status: 400, message: 'Cible de signalement invalide.' };
		if (input.expectedProfileId && targetId !== input.expectedProfileId) return { ok: false, status: 400, message: 'Cible de signalement invalide.' };
		const result = await supabase.from('profiles').select('id,display_name').eq('id', targetId).maybeSingle();
		if (result.error) return failService();
		const row = result.data as { id?: string; display_name?: string | null } | null;
		if (!row?.id) return { ok: false, status: 404, message: 'Contenu introuvable.' };
		targetLabel = `Profil de ${row.display_name?.trim() || 'membre'}`;
	} else if (targetType === 'guide_entry') {
		if (!uuidSchema.safeParse(targetId).success) return { ok: false, status: 400, message: 'Cible de signalement invalide.' };
		const result = await supabase.from('guide_entries').select('id,target_type,target_id,title').eq('id', targetId).maybeSingle();
		if (result.error) return failService();
		const row = result.data as { id?: string; target_type?: string; target_id?: string; title?: string } | null;
		if (!row?.id) return { ok: false, status: 404, message: 'Contenu introuvable.' };
		if (input.expectedGuideTarget && (row.target_type !== input.expectedGuideTarget.type || row.target_id !== input.expectedGuideTarget.id)) {
			return { ok: false, status: 404, message: 'Contenu introuvable.' };
		}
		targetLabel = `Contribution de guide — ${row.title ?? ''}`;
	}
	const { error: failure } = await supabase.from('fight_reports').insert({
		fight_id: fightId,
		target_type: targetType,
		target_id: targetId,
		target_label: targetLabel.slice(0, 200),
		reporter_id: user.id,
		reason: legacyReportReason(parsed.data.reasons[0] as ReportReason),
		reasons: parsed.data.reasons,
		message: parsed.data.message
	});
	if (failure) {
		const text = failure.message ?? '';
		if (failure.code === '23505') return { ok: false, status: 409, message: 'Tu as déjà signalé ce contenu.' };
		if (text.includes('RATE_DAILY')) return { ok: false, status: 429, message: `Limite de ${MAX_REPORTS_PER_DAY} signalements atteinte pour aujourd’hui.` };
		if (text.includes('BANNED')) return { ok: false, status: 403, message: 'Ton compte est suspendu.' };
		if (text.includes('TARGET_NOT_FOUND') || failure.code === '42501') return { ok: false, status: 404, message: 'Contenu introuvable.' };
		if (text.includes('INVALID_TARGET')) return { ok: false, status: 400, message: 'Cible de signalement invalide.' };
		if (text.includes('AUTH_REQUIRED')) return { ok: false, status: 401, message: 'Connecte-toi pour envoyer un signalement.' };
		return { ok: false, status: 503, message: 'Impossible d’envoyer le signalement. Réessaie plus tard.' };
	}
	return { ok: true, message: 'Signalement envoyé. Merci, la modération va le vérifier.' };
}

export async function submitRemovalRequest(locals: App.Locals, form: FormData): Promise<ActionResult> {
	const parsed = readRemovalRequestForm(form);
	if (!parsed.success) {
		return { ok: false, status: 400, message: parsed.error.issues[0]?.message ?? 'Vérifie les champs de la demande.' };
	}
	const supabase = locals.supabase;
	if (!supabase) return { ok: false, status: 503, message: 'Le formulaire est temporairement indisponible. Réessaie plus tard.' };
	const { error: failure } = await supabase.rpc('submit_removal_request', {
		p_requester_name: parsed.data.requester_name,
		p_requester_email: parsed.data.requester_email,
		p_target_type: parsed.data.target_type,
		p_target_url: parsed.data.target_url,
		p_target_label: parsed.data.target_label,
		p_message: parsed.data.message
	});
	if (failure) {
		const text = failure.message ?? '';
		if (text.includes('INVALID_NAME')) return { ok: false, status: 400, message: 'Indique ton nom (2 à 80 caractères).' };
		if (text.includes('INVALID_EMAIL')) return { ok: false, status: 400, message: 'Indique une adresse e-mail valide.' };
		if (text.includes('INVALID_TARGET')) return { ok: false, status: 400, message: 'Vérifie le type de contenu et le lien.' };
		if (text.includes('INVALID_URL')) return { ok: false, status: 400, message: 'Le lien doit commencer par http:// ou https://.' };
		if (text.includes('INVALID_MESSAGE')) return { ok: false, status: 400, message: 'Décris la demande en 20 à 2000 caractères.' };
		if (text.includes('RATE_DAILY')) return { ok: false, status: 429, message: 'Trop de demandes ont été envoyées pour cette adresse. Réessaie demain.' };
		return { ok: false, status: 503, message: 'Impossible d’enregistrer la demande. Réessaie plus tard.' };
	}
	return { ok: true, message: 'Demande de retrait enregistrée. La modération répondra à l’adresse indiquée.' };
}

export function moderationErrorMessage(failure: { message?: string | null } | null | undefined, fallback: string) {
	const text = failure?.message ?? '';
	if (text.includes('SELF_MODERATION')) return 'Tu ne peux pas appliquer cette action à ton propre compte.';
	if (text.includes('INVALID_REASON')) return 'Indique un motif de 3 à 500 caractères.';
	if (text.includes('INVALID_DURATION')) return 'Choisis une durée de suspension entre 1 et 365 jours.';
	if (text.includes('INVALID_USER')) return 'Compte invalide.';
	if (text.includes('NOT_FOUND')) return 'Le contenu ou le compte est introuvable.';
	if (text.includes('NOT_SUSPENDED')) return 'Ce compte n’a pas de suspension active.';
	if (text.includes('FORBIDDEN')) return 'Action non autorisée pour ce rôle ou cette cible.';
	if (text.includes('BANNED')) return 'Ton compte est suspendu.';
	if (text.includes('AUTH_REQUIRED')) return 'Connecte-toi pour continuer.';
	return fallback;
}

export async function fetchOpenReport(supabase: Supabase, reportId: string) {
	const { data, error } = await supabase.from('fight_reports').select('id,target_type,target_id,target_label,fight_id,status').eq('id', reportId).maybeSingle();
	if (error) return { error: true as const };
	const row = data as { id?: string; target_type?: string; target_id?: string; fight_id?: string | null } | null;
	if (!row?.id) return { error: false as const, report: null };
	return { error: false as const, report: row };
}
