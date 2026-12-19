import { error } from '@sveltejs/kit';
import { z } from 'zod';
import {
	SUPPORT_ENTRY_SELECT,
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
		.limit(50);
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

export async function listAdminSupportEntries(supabase: App.Locals['supabase']): Promise<SupportEntry[]> {
	if (!supabase) return [];
	const { data, error: failure } = await supabase.from('support_entries')
		.select(SUPPORT_ENTRY_SELECT)
		.order('sort_order', { ascending: true })
		.order('created_at', { ascending: true })
		.limit(200);
	if (failure) error(503, 'Les entrées de soutien sont temporairement indisponibles.');
	return parseSupportEntries(data);
}

function rowFromForm(entry: SupportEntryForm) {
	const isAd = entry.kind === 'ad';
	const isEmbed = isAd && Boolean(entry.embedUrl);
	return {
		kind: entry.kind,
		title: entry.title,
		description: entry.description,
		url: !isAd || !isEmbed ? entry.url : null,
		image_url: isAd && !isEmbed ? entry.imageUrl : null,
		embed_url: isEmbed ? entry.embedUrl : null,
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
	const result = id
		? await supabase.from('support_entries').update(row).eq('id', id)
		: await supabase.from('support_entries').insert(row);
	if (result.error) return { ok: false, status: 503, message: 'Enregistrement impossible. Vérifie les valeurs et réessaie.' };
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
