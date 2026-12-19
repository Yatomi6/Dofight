import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals }) => {
	const user = await locals.getUser();
	const supabase = locals.supabase;
	if (!user || !supabase) error(401, 'Connecte-toi pour exporter tes données.');
	const [profile, fights, reports, favorites, timestamps, follows, notifications, guideEntries, savedFilters] = await Promise.all([
		supabase.from('profiles').select('display_name,bio,links,created_at').eq('id', user.id).maybeSingle(),
		supabase.from('fights').select('id,encounter_id,turns,duration_seconds,video_url,description,published,created_at').eq('author_id', user.id).order('created_at', { ascending: false }),
		supabase.from('fight_reports').select('fight_id,reason,reasons,message,status,created_at').eq('reporter_id', user.id).order('created_at', { ascending: false }),
		supabase.from('fight_favorites').select('fight_id,created_at').eq('user_id', user.id).order('created_at', { ascending: false }),
		supabase.from('fight_timestamps').select('fight_id,label,seconds,created_at').eq('author_id', user.id).order('created_at', { ascending: false }),
		supabase.from('author_follows').select('author_id,created_at').eq('follower_id', user.id).order('created_at', { ascending: false }),
		supabase.from('user_notifications').select('fight_id,author_id,type,changes,created_at,read_at').eq('user_id', user.id).order('created_at', { ascending: false }),
		supabase.from('guide_entries').select('target_type,target_id,kind,title,body,url,created_at').eq('author_id', user.id).order('created_at', { ascending: false }),
		supabase.from('saved_filters').select('name,query,summary,created_at').eq('user_id', user.id).order('created_at', { ascending: false })
	]);
	if (profile.error || fights.error || reports.error || favorites.error || timestamps.error || follows.error || notifications.error || guideEntries.error || savedFilters.error) error(503, 'Export temporairement indisponible.');
	const fightIds = (fights.data ?? []).map((row) => row.id as string);
	const [participants, achievements, screenshots] = fightIds.length
		? await Promise.all([
			supabase.from('fight_participants').select('fight_id,position,class_id,level,stuff').in('fight_id', fightIds).order('position'),
			supabase.from('fight_achievements').select('fight_id,achievement_id').in('fight_id', fightIds),
			supabase.from('fight_screenshots').select('fight_id,kind,caption,created_at').in('fight_id', fightIds).order('created_at')
		])
		: [{ data: [], error: null }, { data: [], error: null }, { data: [], error: null }];
	if (participants.error || achievements.error || screenshots.error) error(503, 'Export temporairement indisponible.');
	const publications = (fights.data ?? []).map((row) => ({
		...row,
		participants: (participants.data ?? []).filter((entry) => entry.fight_id === row.id).map(({ fight_id: _fightId, ...rest }) => rest),
		achievements: (achievements.data ?? []).filter((entry) => entry.fight_id === row.id).map((entry) => entry.achievement_id),
		screenshots: (screenshots.data ?? []).filter((entry) => entry.fight_id === row.id).map(({ fight_id: _fightId, ...rest }) => rest)
	}));
	const payload = {
		exported_at: new Date().toISOString(),
		account: { id: user.id, email: user.email ?? '' },
		profile: profile.data ?? null,
		publications,
		reports: reports.data ?? [],
		favorites: favorites.data ?? [],
		timestamps: timestamps.data ?? [],
		follows: follows.data ?? [],
		notifications: notifications.data ?? [],
		guide_contributions: guideEntries.data ?? [],
		saved_filters: savedFilters.data ?? []
	};
	return new Response(JSON.stringify(payload, null, 2), {
		headers: {
			'content-type': 'application/json; charset=utf-8',
			'content-disposition': 'attachment; filename="dofight-donnees.json"',
			'cache-control': 'no-store'
		}
	});
};
