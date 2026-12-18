import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';

const api = 'https://api.dofindex.com';
const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error('SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont nécessaires pour importer le catalogue.');
const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));
let nextRequest = 0;

// The published limit is five requests per second. Keep starts 250 ms apart,
// including retries and parallel workers, and honor Retry-After.
async function request(path) {
	for (let attempt = 0; attempt < 4; attempt++) {
		const start = Math.max(Date.now(), nextRequest);
		nextRequest = start + 250;
		await wait(Math.max(0, start - Date.now()));
		try {
			const response = await fetch(api + path, { signal: AbortSignal.timeout(20000), headers: { Accept: 'application/json' } });
			if (response.ok) return await response.json();
			if (response.status === 429) {
				const seconds = Number(response.headers.get('retry-after')) || 5;
				nextRequest = Math.max(nextRequest, Date.now() + seconds * 1000);
			} else if (response.status < 500) {
				throw new Error('API HTTP ' + response.status + ' pour ' + path);
			}
			if (attempt === 3) throw new Error('API indisponible : ' + path);
		} catch (error) {
			if (attempt === 3 || String(error.message).startsWith('API HTTP')) throw error;
		}
		await wait(1000 * (attempt + 1));
	}
	throw new Error('API indisponible : ' + path);
}

async function list(path) {
	const entries = [];
	for (let offset = 0; ; offset += 100) {
		const page = await request(path + '?beta=false&temporis=false&removed=false&sort=id&limit=100&offset=' + offset);
		entries.push(...page.results);
		if (entries.length >= page.total || page.results.length === 0) break;
	}
	return entries;
}

function level(...values) {
	return values.find(value => Number.isInteger(value) && value >= 1 && value <= 200);
}

const text = (value, limit = 160) => Array.from((value ?? '').trim()).slice(0, limit).join('');
async function upsert(table, rows) {
	for (let offset = 0; offset < rows.length; offset += 100) {
		const { error } = await supabase.from(table).upsert(rows.slice(offset, offset + 100));
		if (error) throw new Error('Import ' + table + ' : ' + error.message);
	}
}

function encounter(id, title, kind, recommendedLevel) {
	if (!title || recommendedLevel === undefined) return null;
	return { id, title: text(title), kind, level: recommendedLevel, is_demo: false };
}

const version = (await request('/versions')).game.version;
if (!/^\d+(\.\d+)+$/.test(version)) throw new Error('Version de jeu invalide.');
const cache = '.cache/dofindex/' + version;
await mkdir(cache, { recursive: true });

const dungeons = await list('/fr/dungeons');
const dungeonRows = [], bosses = [];
for (const dungeon of dungeons) {
	const row = encounter('dofindex-dungeon-' + dungeon.id, dungeon.name, 'Donjon', level(dungeon.optimalLevel, dungeon.minLevel));
	if (!row) continue;
	dungeonRows.push(row);
	for (const boss of dungeon.bosses ?? []) {
		if (boss.name) bosses.push({ id: row.id + '-boss-' + boss.id, encounter_id: row.id, name: text(boss.name) });
	}
}
await upsert('encounters', dungeonRows);
await upsert('bosses', bosses);
console.log('Donjons importés : ' + dungeonRows.length + '/' + dungeons.length + ', boss : ' + bosses.length + ', version : ' + version);
if (process.argv.includes('--dungeons-only')) process.exit(0);

const quests = await list('/fr/quests');
let processed = 0, imported = 0, withoutLevel = 0;

async function questRows(quest) {
	const path = cache + '/quest-' + quest.id + '.json';
	try {
		return JSON.parse(await readFile(path, 'utf8'));
	} catch (error) {
		if (error.code !== 'ENOENT') throw error;
	}
	const details = await request('/fr/quests/' + quest.id);
	const encounters = [];
	let skipped = 0;
	for (const step of details.steps ?? []) {
		for (const [index, objective] of (step.objectives ?? []).entries()) {
			// A defeat objective or an observed opponent party is explicit combat evidence.
			const enemies = objective.fightParty?.enemies ?? [];
			if (objective.type !== 6 && enemies.length === 0) continue;
			const enemyNames = [...new Set([objective.monster?.name, ...enemies.map(enemy => enemy.name)].filter(Boolean))];
			const objectiveKey = Number.isInteger(objective.id) ? objective.id : step.id + '-' + index;
			const id = 'dofindex-quest-' + quest.id + '-' + objectiveKey;
			const label = enemyNames.join(', ') || step.name || 'Combat ' + (index + 1);
			const row = encounter(id, (details.name ?? quest.name) + ' — ' + label, 'Quête', level(step.optimalLevel, details.levelMin, quest.levelMin, quest.levelMax));
			if (row && (details.name || quest.name)) encounters.push(row);
			else skipped++;
		}
	}
	const result = { encounters, skipped };
	// Store only the factual identifiers, names and levels used by Dofight.
	await writeFile(path, JSON.stringify(result));
	return result;
}

for (let index = 0; index < quests.length; index += 50) {
	const batch = quests.slice(index, index + 50);
	// A small worker pool overlaps network latency while request() limits starts.
	let cursor = 0;
	const collected = [];
	await Promise.all(Array.from({ length: 4 }, async () => {
		while (cursor < batch.length) {
			const result = await questRows(batch[cursor++]);
			collected.push(...result.encounters);
			withoutLevel += result.skipped;
		}
	}));
	const unique = [...new Map(collected.map(row => [row.id, row])).values()];
	await upsert('encounters', unique);
	processed += batch.length;
	imported += unique.length;
	console.log('Quêtes analysées : ' + processed + '/' + quests.length + ' ; combats importés : ' + imported);
}
console.log('Import terminé : ' + imported + ' objectifs de combat, ' + withoutLevel + ' objectifs sans niveau/nom valide.');
