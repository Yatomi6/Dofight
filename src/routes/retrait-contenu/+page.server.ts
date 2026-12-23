import { fail } from '@sveltejs/kit';
import { submitRemovalRequest } from '#lib/server/moderation.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	try {
		return { loggedIn: Boolean(await locals.getUser()) };
	} catch {
		return { loggedIn: false };
	}
};

export const actions: Actions = {
	request: async ({ locals, request }) => {
		const result = await submitRemovalRequest(locals, await request.formData());
		if (!result.ok) return fail(result.status, { message: result.message, error: true });
		return { message: result.message };
	}
};
