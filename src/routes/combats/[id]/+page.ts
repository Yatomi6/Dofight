import { error } from '@sveltejs/kit';
import { fights } from '#lib/fights.js';
import type { PageLoad } from './$types';

export const load: PageLoad = ({ params }) => {
	const fight = fights.find((item) => item.id === params.id);
	if (!fight) error(404, 'Combat introuvable');
	return { fight };
};
