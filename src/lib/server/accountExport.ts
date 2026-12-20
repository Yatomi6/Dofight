import { error } from '@sveltejs/kit';

type Row = Record<string, unknown>;
type Supabase = NonNullable<App.Locals['supabase']>;
type QueryPage<T> = PromiseLike<{ data: T[] | null; error: unknown }>;

const EXPORT_PAGE_SIZE = 1000;
const FIGHT_CHUNK_SIZE = 50;
const EXPORT_UNAVAILABLE = 'Export temporairement indisponible.';

async function loadAllRows<T>(fetchPage: (from: number, to: number) => QueryPage<T>): Promise<T[]> {
	const rows: T[] = [];
	for (let offset = 0; ; offset += EXPORT_PAGE_SIZE) {
		const { data, error: failure } = await fetchPage(offset, offset + EXPORT_PAGE_SIZE - 1);
		if (failure) error(503, EXPORT_UNAVAILABLE);
		const page = (data ?? []) as T[];
		rows.push(...page);
		if (page.length < EXPORT_PAGE_SIZE) return rows;
	}
}

async function loadFightChildRows<T>(supabase: Supabase, table: string, columns: string, fightIds: string[], orders: [string, boolean][]): Promise<T[]> {
	const rows: T[] = [];
	for (let start = 0; start < fightIds.length; start += FIGHT_CHUNK_SIZE) {
		const ids = fightIds.slice(start, start + FIGHT_CHUNK_SIZE);
		const part = await loadAllRows<T>((from, to) => {
			let query = supabase.from(table).select(columns).in('fight_id', ids);
			for (const [column, ascending] of orders) query = query.order(column, { ascending });
			return query.range(from, to) as unknown as QueryPage<T>;
		});
		rows.push(...part);
	}
	return rows;
}

export async function buildAccountExport(supabase: Supabase, userId: string) {
	const profile = await supabase.from('profiles').select('display_name,avatar_url,bio,links,created_at').eq('id', userId).maybeSingle();
	if (profile.error) error(503, EXPORT_UNAVAILABLE);
	const [fights, reports, favorites, timestamps, follows, notifications, guideEntries, savedFilters] = await Promise.all([
		loadAllRows<Row>((from, to) => supabase.from('fights').select('id,encounter_id,turns,duration_seconds,video_url,description,game_version,published,created_at').eq('author_id', userId).order('created_at', { ascending: false }).order('id', { ascending: true }).range(from, to)),
		loadAllRows<Row>((from, to) => supabase.from('fight_reports').select('fight_id,reason,reasons,message,status,created_at').eq('reporter_id', userId).order('created_at', { ascending: false }).order('id', { ascending: true }).range(from, to)),
		loadAllRows<Row>((from, to) => supabase.from('fight_favorites').select('fight_id,created_at').eq('user_id', userId).order('created_at', { ascending: false }).order('fight_id', { ascending: true }).range(from, to)),
		loadAllRows<Row>((from, to) => supabase.from('fight_timestamps').select('fight_id,title,label,seconds,status,approved_at,approved_by,created_at').eq('author_id', userId).order('created_at', { ascending: false }).order('id', { ascending: true }).range(from, to)),
		loadAllRows<Row>((from, to) => supabase.from('author_follows').select('author_id,created_at').eq('follower_id', userId).order('created_at', { ascending: false }).order('author_id', { ascending: true }).range(from, to)),
		loadAllRows<Row>((from, to) => supabase.from('user_notifications').select('fight_id,author_id,type,changes,created_at,read_at').eq('user_id', userId).order('created_at', { ascending: false }).order('id', { ascending: true }).range(from, to)),
		loadAllRows<Row>((from, to) => supabase.from('guide_entries').select('target_type,target_id,kind,title,body,url,created_at').eq('author_id', userId).order('created_at', { ascending: false }).order('id', { ascending: true }).range(from, to)),
		loadAllRows<Row>((from, to) => supabase.from('saved_filters').select('name,query,summary,created_at').eq('user_id', userId).order('created_at', { ascending: false }).order('id', { ascending: true }).range(from, to))
	]);
	const fightIds = fights.map((row) => String(row.id));
	const [participants, achievements, screenshots] = fightIds.length
		? await Promise.all([
				loadFightChildRows<Row & { fight_id?: unknown }>(supabase, 'fight_participants', 'fight_id,position,class_id,level,stuff', fightIds, [
					['fight_id', true],
					['position', true]
				]),
				loadFightChildRows<{ fight_id?: unknown; achievement_id?: unknown }>(supabase, 'fight_achievements', 'fight_id,achievement_id', fightIds, [
					['fight_id', true],
					['achievement_id', true]
				]),
				loadFightChildRows<Row & { fight_id?: unknown }>(supabase, 'fight_screenshots', 'fight_id,storage_path,kind,caption,position,created_at', fightIds, [
					['fight_id', true],
					['position', true],
					['id', true]
				])
			])
		: [[], [], []];
	const publications = fights.map((row) => ({
		...row,
		participants: participants.filter((entry) => entry.fight_id === row.id).map(({ fight_id: _fightId, ...rest }) => rest),
		achievements: achievements.filter((entry) => entry.fight_id === row.id).map((entry) => entry.achievement_id),
		screenshots: screenshots.filter((entry) => entry.fight_id === row.id).map(({ fight_id: _fightId, ...rest }) => rest)
	}));
	return {
		exported_at: new Date().toISOString(),
		account: { id: userId },
		profile: profile.data ?? null,
		publications,
		reports,
		favorites,
		timestamps,
		follows,
		notifications,
		guide_contributions: guideEntries,
		saved_filters: savedFilters
	};
}
