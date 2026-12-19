import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals }) => {
	const user = await locals.getUser();
	const supabase = locals.supabase;
	if (!user || !supabase) error(401, 'Connecte-toi pour exporter tes données.');
	const [profile, fights, reports] = await Promise.all([
		supabase.from('profiles').select('display_name,created_at').eq('id', user.id).maybeSingle(),
		supabase.from('fights').select('id,encounter_id,turns,duration_seconds,video_url,description,published,created_at').eq('author_id', user.id).order('created_at', { ascending: false }),
		supabase.from('fight_reports').select('fight_id,reason,message,status,created_at').eq('reporter_id', user.id).order('created_at', { ascending: false })
	]);
	if (profile.error || fights.error || reports.error) error(503, 'Export temporairement indisponible.');
	const fightIds = (fights.data ?? []).map((row) => row.id as string);
	const [participants, achievements] = fightIds.length
		? await Promise.all([
			supabase.from('fight_participants').select('fight_id,position,class_id,level,stuff').in('fight_id', fightIds).order('position'),
			supabase.from('fight_achievements').select('fight_id,achievement_id').in('fight_id', fightIds)
		])
		: [{ data: [], error: null }, { data: [], error: null }];
	if (participants.error || achievements.error) error(503, 'Export temporairement indisponible.');
	const publications = (fights.data ?? []).map((row) => ({
		...row,
		participants: (participants.data ?? []).filter((entry) => entry.fight_id === row.id).map(({ fight_id: _fightId, ...rest }) => rest),
		achievements: (achievements.data ?? []).filter((entry) => entry.fight_id === row.id).map((entry) => entry.achievement_id)
	}));
	const payload = {
		exported_at: new Date().toISOString(),
		account: { id: user.id, email: user.email ?? '' },
		profile: profile.data ?? null,
		publications,
		reports: reports.data ?? []
	};
	return new Response(JSON.stringify(payload, null, 2), {
		headers: {
			'content-type': 'application/json; charset=utf-8',
			'content-disposition': 'attachment; filename="dofight-donnees.json"',
			'cache-control': 'no-store'
		}
	});
};
