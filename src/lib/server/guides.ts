import { fail } from '@sveltejs/kit';
import { z } from 'zod';
import { guideEntrySchema, readGuideEntryForm, type GuideEntry, type GuideTargetType } from '../guides.js';

const guideRowSchema = z.object({
	id: z.string(),
	target_type: z.enum(['dungeon', 'class', 'achievement']),
	target_id: z.string(),
	kind: z.enum(['tip', 'resource']),
	title: z.string(),
	body: z.string().nullable(),
	url: z.string().nullable(),
	author_id: z.string().nullable(),
	created_at: z.string()
});

export async function listGuideEntries(supabase: App.Locals['supabase'], targetType: GuideTargetType, targetId: string): Promise<GuideEntry[]> {
	if (!supabase) return [];
	const { data, error: failure } = await supabase.from('guide_entries')
		.select('id,target_type,target_id,kind,title,body,url,author_id,created_at')
		.eq('target_type', targetType).eq('target_id', targetId)
		.order('created_at', { ascending: false }).order('id', { ascending: true }).limit(100);
	if (failure) return [];
	const rows = z.array(guideRowSchema).parse(data ?? []);
	const authorIds = [...new Set(rows.map((row) => row.author_id).filter((id): id is string => Boolean(id)))];
	const names = new Map<string, string>();
	const avatars = new Map<string, string | null>();
	if (authorIds.length) {
		const { data: profiles } = await supabase.from('profiles').select('id,display_name,avatar_url').in('id', authorIds);
		for (const profile of profiles ?? []) {
			if (profile.id && profile.display_name) names.set(String(profile.id), String(profile.display_name));
			if (profile.id) avatars.set(String(profile.id), profile.avatar_url ? String(profile.avatar_url) : null);
		}
	}
	return rows.map((row) => guideEntrySchema.parse({
		id: row.id,
		target_type: row.target_type,
		target_id: row.target_id,
		kind: row.kind,
		title: row.title,
		body: row.body ?? '',
		url: row.url,
		author_id: row.author_id,
		author_name: row.author_id ? names.get(row.author_id) ?? 'Membre Dofight' : 'Auteur supprimé',
		author_avatar_url: row.author_id ? avatars.get(row.author_id) ?? null : null,
		created_at: row.created_at
	}));
}

export async function submitGuideEntry(locals: App.Locals, targetType: GuideTargetType, targetId: string, request: Request) {
	const user = await locals.getUser();
	if (!user || !locals.supabase) return fail(401, { message: 'Connecte-toi pour proposer un conseil ou une ressource.' });
	const result = readGuideEntryForm(await request.formData());
	if (!result.success) {
		const message = result.error.issues[0]?.message ?? 'Vérifie le titre, le texte et l’URL.';
		return fail(400, { message });
	}
	const { error: failure } = await locals.supabase.from('guide_entries').insert({
		target_type: targetType,
		target_id: targetId,
		kind: result.data.kind,
		title: result.data.title,
		body: result.data.body,
		url: result.data.kind === 'resource' ? result.data.url : null,
		author_id: user.id
	});
	if (failure) {
		const text = failure.message ?? '';
		if (text.includes('RATE_TARGET')) return fail(429, { message: 'Limite de 10 contributions atteinte pour cet élément.' });
		if (text.includes('RATE_DAILY')) return fail(429, { message: 'Limite de 20 contributions atteinte pour aujourd’hui.' });
		if (text.includes('BANNED')) return fail(403, { message: 'Ton compte est suspendu.' });
		if (text.includes('TARGET_NOT_FOUND')) return fail(404, { message: 'Cet élément est introuvable.' });
		if (text.includes('AUTH_REQUIRED')) return fail(401, { message: 'Connecte-toi pour contribuer.' });
		if (failure.code === '23514' || text.includes('guide_entries_shape')) {
			return fail(400, { message: 'Vérifie le titre, le texte et l’URL.' });
		}
		return fail(503, { message: 'Impossible d’enregistrer ta contribution. Réessaie plus tard.' });
	}
	return { message: result.data.kind === 'resource' ? 'Ressource partagée.' : 'Conseil publié.' };
}

export async function deleteGuideEntry(locals: App.Locals, request: Request) {
	const user = await locals.getUser();
	if (!user || !locals.supabase) return fail(401, { message: 'Connecte-toi pour gérer les contributions.' });
	const parsed = z.object({ id: z.uuid() }).safeParse(Object.fromEntries(await request.formData()));
	if (!parsed.success) return fail(400, { message: 'Contribution invalide.' });
	const { error: failure } = await locals.supabase.from('guide_entries').delete().eq('id', parsed.data.id);
	if (failure) return fail(503, { message: 'Impossible de supprimer cette contribution. Réessaie plus tard.' });
	return { message: 'Contribution supprimée.' };
}

