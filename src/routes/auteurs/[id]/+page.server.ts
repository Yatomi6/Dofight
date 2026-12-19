import { error } from '@sveltejs/kit';
import { listClassImages, listFights } from '#lib/server/catalogue.js';
import type { PageServerLoad } from './$types';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const load: PageServerLoad = async ({ locals, params }) => {
	if (!uuid.test(params.id) || !locals.supabase) error(404, 'Auteur introuvable');
	const [profile, allFights, classImages] = await Promise.all([
		locals.supabase.from('profiles').select('display_name').eq('id', params.id).maybeSingle(),
		listFights(locals.supabase),
		listClassImages(locals.supabase)
	]);
	const fights = allFights.filter((fight) => fight.author_id === params.id);
	if (!profile.data && !fights.length) {
		if (profile.error) error(503, 'Le profil est temporairement indisponible.');
		error(404, 'Auteur introuvable');
	}
	return {
		author: { id: params.id, name: profile.data?.display_name ?? fights[0]?.author_name ?? 'Auteur Dofight' },
		fights,
		classImages
	};
};
