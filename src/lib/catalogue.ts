import { z } from 'zod';

export const fightKinds = ['Donjon', 'Quête', 'Défi'] as const;

export const fightSchema = z.object({
	id: z.string(),
	title: z.string(),
	kind: z.enum(fightKinds),
	level: z.number().int().min(1).max(200),
	team: z.array(z.string()),
	turns: z.number().int().positive(),
	description: z.string(),
	bosses: z.array(z.string()),
	achievements: z.array(z.string()),
	is_demo: z.boolean()
});

export type Fight = z.infer<typeof fightSchema>;

export const filterSchema = z.object({
	q: z.string().trim().max(120).default(''),
	kind: z.union([z.literal(''), z.enum(fightKinds)]).default(''),
	member: z.string().trim().max(80).default('')
});

export type Filters = z.infer<typeof filterSchema>;

const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('fr');

export function filterFights(fights: Fight[], filters: Filters) {
	const query = normalize(filters.q);
	return fights.filter((fight) =>
		(!filters.kind || fight.kind === filters.kind) &&
		(!filters.member || fight.team.includes(filters.member)) &&
		normalize([fight.title, ...fight.team, ...fight.bosses, ...fight.achievements].join(' ')).includes(query)
	);
}
