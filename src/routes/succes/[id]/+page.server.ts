import { error, fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { parseBestFightCriterion } from '#lib/explore.js';
import { isAdmin } from '#lib/server/admin.js';
import { getAchievementDetails, listBestFights } from '#lib/server/explore.js';
import { deleteGuideEntry, listGuideEntries, submitGuideEntry } from '#lib/server/guides.js';
import { submitReport } from '#lib/server/moderation.js';
import type { Actions, PageServerLoad } from './$types';

const idSchema = z
	.string()
	.regex(/^[a-z0-9-]+$/)
	.max(120);

function parsePage(raw: string | null) {
	const value = Number(raw ?? '1');
	return Number.isInteger(value) && value >= 1 ? Math.min(value, 10000) : 1;
}

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const parsedId = idSchema.safeParse(params.id);
	if (!parsedId.success) error(404, 'Succès introuvable');
	const id = parsedId.data;
	const criterion = parseBestFightCriterion(url.searchParams.get('critere'));
	const page = parsePage(url.searchParams.get('page'));
	const [details, user] = await Promise.all([getAchievementDetails(locals.supabase, id), locals.getUser()]);
	if (!details) error(404, 'Succès introuvable');
	const [best, entries, admin] = await Promise.all([listBestFights(locals.supabase, { type: 'achievement', achievementId: details.achievement.id }, criterion, page), listGuideEntries(locals.supabase, 'achievement', id), user ? isAdmin(locals) : Promise.resolve(false)]);
	if (best.page !== page) {
		const params = new URLSearchParams();
		if (criterion !== 'duree') params.set('critere', criterion);
		if (best.page > 1) params.set('page', String(best.page));
		const query = params.toString();
		redirect(307, url.pathname + (query ? '?' + query : ''));
	}
	return {
		achievement: details.achievement,
		dungeon: details.dungeon,
		criterion,
		best,
		entries,
		loggedIn: Boolean(user),
		userId: user?.id ?? null,
		admin
	};
};

export const actions: Actions = {
	addGuide: async ({ locals, params, request }) => {
		const parsedId = idSchema.safeParse(params.id);
		if (!parsedId.success) return fail(404, { message: 'Succès introuvable.' });
		const user = await locals.getUser();
		if (!user) return fail(401, { message: 'Connecte-toi pour proposer un conseil ou une ressource.' });
		const exists = await getAchievementDetails(locals.supabase, parsedId.data);
		if (!exists) return fail(404, { message: 'Succès introuvable.' });
		return submitGuideEntry(locals, 'achievement', parsedId.data, request);
	},
	removeGuide: async ({ locals, params, request }) => {
		const parsedId = idSchema.safeParse(params.id);
		if (!parsedId.success) return fail(404, { message: 'Succès introuvable.' });
		return deleteGuideEntry(locals, 'achievement', parsedId.data, request);
	},
	reportGuide: async ({ locals, params, request }) => {
		const parsedId = idSchema.safeParse(params.id);
		if (!parsedId.success) return fail(404, { message: 'Succès introuvable.' });
		const form = await request.formData();
		const result = await submitReport(locals, {
			targetType: 'guide_entry',
			targetId: String(form.get('entryId') ?? ''),
			reasons: [...new Set(form.getAll('reasons').map((value) => String(value)))],
			message: String(form.get('message') ?? ''),
			expectedGuideTarget: { type: 'achievement', id: parsedId.data }
		});
		if (!result.ok) return fail(result.status, { message: result.message });
		return { message: result.message };
	}
};
