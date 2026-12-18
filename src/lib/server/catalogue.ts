import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { encounterSchema, fightSchema, type Encounter } from '../catalogue.js';
import { demoFights } from '../fights.js';

export async function listFights(supabase: App.Locals['supabase']) {
	if (!supabase) return demoFights;
	const { data, error: failure } = await supabase.from('fight_catalogue')
		.select('id,title,kind,level,team,turns,description,bosses,achievements,is_demo')
		.order('created_at', { ascending: false }).order('id');
	if (failure) error(503, 'Le catalogue est temporairement indisponible.');
	return z.array(fightSchema).parse(data);
}

export async function getFight(supabase: App.Locals['supabase'], id: string) {
	if (!supabase) return demoFights.find((fight) => fight.id === id);
	const { data, error: failure } = await supabase.from('fight_catalogue')
		.select('id,title,kind,level,team,turns,description,bosses,achievements,is_demo')
		.eq('id', id).maybeSingle();
	if (failure) error(503, 'Le combat est temporairement indisponible.');
	return data ? fightSchema.parse(data) : undefined;
}

// Stable pagination keeps the selector complete beyond PostgREST's default row limit.
export async function listEncounters(supabase: App.Locals['supabase']): Promise<Encounter[]> {
	if (!supabase) {
		return demoFights.map(({ id, title, level, kind, is_demo }) => ({ id, title, level, kind, is_demo }));
	}
	const encounters: Encounter[] = [];
	const pageSize = 500;
	for (let offset = 0; ; offset += pageSize) {
		const { data, error: failure } = await supabase.from('encounters')
			.select('id,title,kind,level,is_demo').order('title').order('id')
			.range(offset, offset + pageSize - 1);
		if (failure) error(503, 'Le catalogue des combats est temporairement indisponible.');
		const rows = z.array(encounterSchema).parse(data);
		encounters.push(...rows);
		if (rows.length < pageSize) return encounters;
	}
}

export async function getEncounter(supabase: App.Locals['supabase'], id: string): Promise<Encounter | undefined> {
	if (!supabase) return (await listEncounters(supabase)).find((entry) => entry.id === id);
	const { data, error: failure } = await supabase.from('encounters')
		.select('id,title,kind,level,is_demo').eq('id', id).maybeSingle();
	if (failure) error(503, 'Le catalogue des combats est temporairement indisponible.');
	return data ? encounterSchema.parse(data) : undefined;
}

export async function listReferences(supabase: App.Locals['supabase']) {
	if (!supabase) return {
		classes: [...new Set(demoFights.flatMap((f) => f.team))].sort().map((name) => ({ id: name, name })),
		encounters: await listEncounters(supabase),
		bosses: [], achievements: []
	};
	const [classes, encounters, bosses, achievements] = await Promise.all([
		supabase.from('classes').select('id,name').order('name'),
		listEncounters(supabase),
		supabase.from('bosses').select('id,encounter_id,name').order('name'),
		supabase.from('achievements').select('id,encounter_id,name').order('name')
	]);
	if ([classes, bosses, achievements].some((result) => result.error)) {
		error(503, 'Les références du catalogue sont temporairement indisponibles.');
	}
	return {
		classes: classes.data ?? [], encounters,
		bosses: bosses.data ?? [], achievements: achievements.data ?? []
	};
}
