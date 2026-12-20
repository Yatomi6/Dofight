import { error } from '@sveltejs/kit';
import { z } from 'zod';
import {
	SUPPORT_ENTRY_LIMIT,
	SUPPORT_ENTRY_SELECT,
	adsenseEntryFromEnv,
	parseSupportEntries,
	supportEntryFormSchema,
	type SupportEntry,
	type SupportEntryForm
} from '../support.js';

export type PublicSupportEntries = {
	links: SupportEntry[];
	ads: SupportEntry[];
	unavailable: boolean;
};
export type SupportMutation = { ok: true; message: string } | { ok: false; status: number; message: string };

export async function listActiveSupportEntries(supabase: App.Locals['supabase']): Promise<PublicSupportEntries> {
	if (!supabase) return { links: [], ads: [], unavailable: false };
	const { data, error: failure } = await supabase.from('support_entries')
		.select(SUPPORT_ENTRY_SELECT)
		.eq('active', true)
		.order('sort_order', { ascending: true })
		.order('created_at', { ascending: true })
		.limit(SUPPORT_ENTRY_LIMIT);
	if (failure) {
		console.warn('Entrées de soutien indisponibles :', failure.message);
		return { links: [], ads: [], unavailable: true };
	}
	const entries = parseSupportEntries(data);
	return {
		links: entries.filter((entry) => entry.kind === 'link'),
		ads: entries.filter((entry) => entry.kind === 'ad'),
		unavailable: false
	};
}

export function withEnvAdsense(entries: PublicSupportEntries, client: string | null | undefined, slot: string | null | undefined): PublicSupportEntries {
	const envAdsense = adsenseEntryFromEnv(client, slot);
	if (!envAdsense || entries.ads.some((ad) => ad.adsenseClient && ad.adsenseSlot)) return entries;
	return { ...entries, ads: [...entries.ads, envAdsense] };
}

export async function listAdminSupportEntries(supabase: App.Locals['supabase']): Promise<SupportEntry[]> {
	if (!supabase) return [];
	const { data, error: failure } = await supabase.from('support_entries')
		.select(SUPPORT_ENTRY_SELECT)
		.order('sort_order', { ascending: true })
		.order('created_at', { ascending: true })
		.limit(SUPPORT_ENTRY_LIMIT);
	if (failure) error(503, 'Les entrées de soutien sont temporairement indisponibles.');
	return parseSupportEntries(data);
}

function rowFromForm(entry: SupportEntryForm) {
	const isAd = entry.kind === 'ad';
	const isEmbed = isAd && Boolean(entry.embedUrl);
	const isAdsense = isAd && Boolean(entry.adsenseClient);
	return {
		kind: entry.kind,
		title: entry.title,
		description: entry.description,
		url: !isAd || (!isEmbed && !isAdsense) ? entry.url : null,
		image_url: isAd && !isEmbed && !isAdsense ? entry.imageUrl : null,
		embed_url: isEmbed ? entry.embedUrl : null,
		adsense_client: isAdsense ? entry.adsenseClient : null,
		adsense_slot: isAdsense ? entry.adsenseSlot : null,
		active: entry.active,
		sort_order: entry.sortOrder
	};
}

export async function saveSupportEntry(supabase: App.Locals['supabase'], input: unknown): Promise<SupportMutation> {
	if (!supabase) return { ok: false, status: 503, message: 'Le soutien est temporairement indisponible.' };
	const parsed = supportEntryFormSchema.safeParse(input);
	if (!parsed.success) {
		return { ok: false, status: 400, message: parsed.error.issues[0]?.message ?? 'Vérifie les champs du formulaire.' };
	}
	const row = rowFromForm(parsed.data);
	const id = parsed.data.id || '';
	if (id) {
		const { data, error: failure } = await supabase.from('support_entries').update(row).eq('id', id).select('id');
		if (failure) return { ok: false, status: 503, message: 'Enregistrement impossible. Vérifie les valeurs et réessaie.' };
		if (!Array.isArray(data) || data.length === 0) {
			return { ok: false, status: 404, message: 'Cette entrée de soutien n’existe plus.' };
		}
		return { ok: true, message: 'Entrée de soutien enregistrée.' };
	}
	const { error: failure } = await supabase.from('support_entries').insert(row);
	if (failure) {
		if (failure.message?.includes('SUPPORT_LIMIT_REACHED')) {
			return { ok: false, status: 409, message: `La limite de ${SUPPORT_ENTRY_LIMIT} entrées de soutien est atteinte.` };
		}
		return { ok: false, status: 503, message: 'Enregistrement impossible. Vérifie les valeurs et réessaie.' };
	}
	return { ok: true, message: 'Entrée de soutien enregistrée.' };
}

export async function deleteSupportEntry(supabase: App.Locals['supabase'], rawId: string): Promise<SupportMutation> {
	if (!supabase) return { ok: false, status: 503, message: 'Le soutien est temporairement indisponible.' };
	const parsed = z.uuid().safeParse(rawId);
	if (!parsed.success) return { ok: false, status: 400, message: 'Entrée de soutien invalide.' };
	const { error: failure } = await supabase.from('support_entries').delete().eq('id', parsed.data);
	if (failure) return { ok: false, status: 503, message: 'Suppression impossible. Réessaie plus tard.' };
	return { ok: true, message: 'Entrée de soutien supprimée.' };
}
