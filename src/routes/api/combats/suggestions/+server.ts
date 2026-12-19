import { json } from '@sveltejs/kit';
import { filterSchema, type FightSort } from '#lib/catalogue.js';
import { listFightSuggestions } from '#lib/server/catalogue.js';
import type { RequestHandler } from './$types';

const shape = filterSchema.shape;
const text = (value: string | null) => {
	const parsed = shape.q.safeParse(value ?? undefined);
	return parsed.success ? parsed.data : '';
};

export const GET: RequestHandler = async ({ locals, url }) => {
	const member = shape.member.safeParse(url.searchParams.get('member') ?? undefined);
	const donjon = shape.donjon.safeParse(url.searchParams.get('donjon') ?? undefined);
	const achievement = shape.achievement.safeParse(url.searchParams.get('achievement') ?? undefined);
	const tri: FightSort = url.searchParams.get('tri') === 'ancien' ? 'ancien' : 'recent';
	const result = await listFightSuggestions(locals.supabase, {
		q: text(url.searchParams.get('q')),
		member: member.success ? member.data : '',
		donjon: donjon.success ? donjon.data : '',
		achievement: achievement.success ? achievement.data : '',
		tri
	});
	return json(result, { headers: { 'cache-control': 'private, max-age=15' } });
};
