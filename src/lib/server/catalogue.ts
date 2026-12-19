import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { bossSchema, encounterSchema, fightSchema, type Encounter } from '../catalogue.js';
import { demoFights } from '../fights.js';

export async function listFights(supabase: App.Locals['supabase']) {
	if (!supabase) return demoFights.filter((fight) => fight.kind === 'Donjon');
	const { data, error: failure } = await supabase.from('fight_catalogue')
		.select('id,title,kind,level,team,participants,turns,duration_seconds,video_url,description,bosses,boss_details,achievements,encounter_id,is_demo,author_id,author_name,created_at')
		.eq('kind', 'Donjon')
		.order('created_at', { ascending: false }).order('id');
	if (failure) error(503, 'Le catalogue est temporairement indisponible.');
	return z.array(fightSchema).parse(data);
}

export async function getFight(supabase: App.Locals['supabase'], id: string) {
	if (!supabase) return demoFights.find((fight) => fight.id === id && fight.kind === 'Donjon');
	const { data, error: failure } = await supabase.from('fight_catalogue')
		.select('id,title,kind,level,team,participants,turns,duration_seconds,video_url,description,bosses,boss_details,achievements,encounter_id,is_demo,author_id,author_name,created_at')
		.eq('id', id).eq('kind', 'Donjon').maybeSingle();
	if (failure) error(503, 'Le combat est temporairement indisponible.');
	if (!data) return undefined;
	const fight = fightSchema.parse(data);
	const names = [...new Set(fight.participants.map((participant) => participant.name))];
	const classesQuery = names.length
		? supabase.from('classes').select('name,image').in('name', names)
		: Promise.resolve({ data: [] as { name: string; image: string | null }[] });
	const [classes, achievements] = await Promise.all([
		classesQuery,
		supabase.from('achievements').select('name,image').eq('encounter_id', fight.encounter_id)
	]);
	const classImages = new Map((classes.data ?? []).map((entry) => [entry.name as string, entry.image as string | null]));
	const achievementImages = new Map((achievements.data ?? []).map((entry) => [entry.name as string, entry.image as string | null]));
	return {
		...fight,
		participants: fight.participants.map((participant) => ({ ...participant, image: classImages.get(participant.name) ?? null })),
		achievement_details: fight.achievements.map((name) => ({ name, image: achievementImages.get(name) ?? null }))
	};
}

export async function listClassImages(supabase: App.Locals['supabase']) {
	const images: Record<string, string> = {};
	if (!supabase) return images;
	const { data, error: failure } = await supabase.from('classes').select('name,image');
	if (failure) error(503, 'Les classes sont temporairement indisponibles.');
	for (const entry of data ?? []) if (entry.image) images[entry.name as string] = entry.image as string;
	return images;
}

// Stable pagination keeps the selector complete beyond PostgREST's default row limit.
export async function listEncounters(supabase: App.Locals['supabase']): Promise<Encounter[]> {
	if (!supabase) {
		return demoFights.filter((fight) => fight.kind === 'Donjon').map(({ id, title, level, kind, is_demo }) => ({ id, title, level, kind, is_demo }));
	}
	const encounters: Encounter[] = [];
	const pageSize = 500;
	for (let offset = 0; ; offset += pageSize) {
		const { data, error: failure } = await supabase.from('encounters')
			.select('id,title,kind,level,is_demo').eq('kind', 'Donjon').order('title').order('id')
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
		.select('id,title,kind,level,is_demo').eq('id', id).eq('kind', 'Donjon').maybeSingle();
	if (failure) error(503, 'Le catalogue des combats est temporairement indisponible.');
	return data ? encounterSchema.parse(data) : undefined;
}

export async function listDungeonAchievements(supabase: App.Locals['supabase'], encounterIds: string[]) {
	const grouped: Record<string, string[]> = {};
	if (!supabase || !encounterIds.length) return grouped;
	const { data, error: failure } = await supabase.from('achievements')
		.select('encounter_id,name').in('encounter_id', encounterIds).order('name');
	if (failure) error(503, 'Les succès du catalogue sont temporairement indisponibles.');
	for (const row of data ?? []) (grouped[row.encounter_id] ??= []).push(row.name);
	return grouped;
}

export async function listReferences(supabase: App.Locals['supabase']) {
	if (!supabase) {
		const encounters = await listEncounters(supabase);
		return {
			classes: [...new Set(demoFights.flatMap((f) => f.team))].sort().map((name) => ({ id: name, name, image: null as string | null })),
			encounters,
			bosses: [], achievements: []
		};
	}
	const [classes, encounters, bosses, achievements] = await Promise.all([
		supabase.from('classes').select('id,name,image').order('name'),
		listEncounters(supabase),
		supabase.from('bosses').select('id,encounter_id,name,image').order('name'),
		supabase.from('achievements').select('id,encounter_id,name,image').order('name')
	]);
	if ([classes, bosses, achievements].some((result) => result.error)) {
		error(503, 'Les références du catalogue sont temporairement indisponibles.');
	}
	const encounterIds = new Set(encounters.map((entry) => entry.id));
	return {
		classes: classes.data ?? [], encounters,
		bosses: (bosses.data ?? []).filter((boss) => encounterIds.has(boss.encounter_id)),
		achievements: (achievements.data ?? []).filter((achievement) => encounterIds.has(achievement.encounter_id))
	};
}
