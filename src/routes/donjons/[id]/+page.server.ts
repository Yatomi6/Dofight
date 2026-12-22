import { error, fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { parseBestFightCriterion } from '#lib/explore.js';
import { isAdmin } from '#lib/server/admin.js';
import { getDungeonBadges } from '#lib/server/badges.js';
import { getDungeonDetails } from '#lib/server/catalogue.js';
import { getDungeonArt } from '#lib/server/gameArt.js';
import { listBestFights } from '#lib/server/explore.js';
import { deleteGuideEntry, listGuideEntries, submitGuideEntry } from '#lib/server/guides.js';
import { submitReport } from '#lib/server/moderation.js';
import type { Actions, PageServerLoad } from './$types';

const idSchema = z
	.string()
	.regex(/^[a-z0-9-]+$/)
	.max(100);

function parsePage(raw: string | null) {
	const value = Number(raw ?? '1');
	return Number.isInteger(value) && value >= 1 ? Math.min(value, 10000) : 1;
}

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const parsedId = idSchema.safeParse(params.id);
	if (!parsedId.success) error(404, 'Donjon introuvable');
	const id = parsedId.data;
	const criterion = parseBestFightCriterion(url.searchParams.get('critere'));
	const page = parsePage(url.searchParams.get('page'));
	const [dungeon, user] = await Promise.all([getDungeonDetails(locals.supabase, id), locals.getUser()]);
	if (!dungeon) error(404, 'Donjon introuvable');
	const [best, entries, admin, badges] = await Promise.all([listBestFights(locals.supabase, { type: 'dungeon', encounterId: id }, criterion, page), listGuideEntries(locals.supabase, 'dungeon', id), user ? isAdmin(locals) : Promise.resolve(false), getDungeonBadges(locals.supabase, id)]);
	if (best.page !== page) {
		const params = new URLSearchParams();
		if (criterion !== 'duree') params.set('critere', criterion);
		if (best.page > 1) params.set('page', String(best.page));
		const query = params.toString();
		redirect(307, url.pathname + (query ? '?' + query : ''));
	}
	return {
		dungeon,
		art: getDungeonArt(id),
		criterion,
		best,
		entries,
		badges,
		loggedIn: Boolean(user),
		userId: user?.id ?? null,
		admin
	};
};

export const actions: Actions = {
	addGuide: async ({ locals, params, request }) => {
		const parsedId = idSchema.safeParse(params.id);
		if (!parsedId.success) return fail(404, { message: 'Donjon introuvable.' });
		const user = await locals.getUser();
		if (!user) return fail(401, { message: 'Connecte-toi pour proposer un conseil ou une ressource.' });
		const exists = await getDungeonDetails(locals.supabase, parsedId.data);
		if (!exists) return fail(404, { message: 'Donjon introuvable.' });
		return submitGuideEntry(locals, 'dungeon', parsedId.data, request);
	},
	removeGuide: async ({ locals, params, request }) => {
		const parsedId = idSchema.safeParse(params.id);
		if (!parsedId.success) return fail(404, { message: 'Donjon introuvable.' });
		return deleteGuideEntry(locals, 'dungeon', parsedId.data, request);
	},
	reportGuide: async ({ locals, params, request }) => {
		const parsedId = idSchema.safeParse(params.id);
		if (!parsedId.success) return fail(404, { message: 'Donjon introuvable.' });
		const form = await request.formData();
		const result = await submitReport(locals, {
			targetType: 'guide_entry',
			targetId: String(form.get('entryId') ?? ''),
			reasons: [...new Set(form.getAll('reasons').map((value) => String(value)))],
			message: String(form.get('message') ?? ''),
			expectedGuideTarget: { type: 'dungeon', id: parsedId.data }
		});
		if (!result.ok) return fail(result.status, { message: result.message });
		return { message: result.message };
	}
};
