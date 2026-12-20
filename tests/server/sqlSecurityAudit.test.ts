import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const migrationsDir = join(process.cwd(), 'supabase', 'migrations');
const migrations = readdirSync(migrationsDir)
	.filter((file) => file.endsWith('.sql'))
	.sort();

function allSql(): string {
	return migrations.map((file) => readFileSync(join(migrationsDir, file), 'utf8')).join('\n');
}

describe('audit statique des migrations Supabase', () => {
	it('chaque fonction security definer fixe un search_path', () => {
		const missing: string[] = [];
		let checked = 0;
		let occurrences = 0;
		for (const file of migrations) {
			const sql = readFileSync(join(migrationsDir, file), 'utf8')
				.replace(/\/\*[\s\S]*?\*\//g, '')
				.replace(/--[^\n]*/g, '');
			occurrences += (sql.match(/\bsecurity\s+definer\b/gi) ?? []).length;
			const functionPattern = /create\s+(?:or\s+replace\s+)?function\s+([\w."]+)\s*\(/gi;
			let match: RegExpExecArray | null;
			while ((match = functionPattern.exec(sql))) {
				const start = match.index;
				const delimiter = /\bas\s+(\$[A-Za-z_]*\$)/i.exec(sql.slice(start));
				let end: number;
				if (delimiter && delimiter.index !== undefined) {
					const tag = delimiter[1];
					const bodyStart = start + delimiter.index + delimiter[0].length;
					const bodyEnd = sql.indexOf(tag, bodyStart);
					const semicolon = bodyEnd === -1 ? -1 : sql.indexOf(';', bodyEnd + tag.length);
					end = semicolon === -1 ? sql.length : semicolon + 1;
				} else {
					const semicolon = sql.indexOf(';', start);
					end = semicolon === -1 ? sql.length : semicolon + 1;
				}
				const block = sql.slice(start, end);
				if (/\bsecurity\s+definer\b/i.test(block)) {
					checked += 1;
					if (!/\bset\s+search_path\s*=/i.test(block)) missing.push(`${file} : ${match[1]}`);
				}
				functionPattern.lastIndex = end;
			}
		}
		// Chaque mention security definer hors commentaire doit correspondre à une fonction analysée.
		expect(occurrences).toBeGreaterThan(0);
		expect(checked).toBe(occurrences);
		expect(missing).toEqual([]);
	});

	it('chaque table publique créée active la Row Level Security', () => {
		const sql = allSql();
		const tables = new Set([...sql.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?([a-z0-9_]+)/gi)].map((match) => match[1].toLowerCase()));
		const withoutRls = [...tables].filter((table) => !new RegExp(`alter\\s+table\\s+(?:if\\s+exists\\s+)?(?:public\\.)?${table}\\s+enable\\s+row\\s+level\\s+security`, 'i').test(sql));
		expect(tables.size).toBeGreaterThanOrEqual(15);
		expect(withoutRls).toEqual([]);
	});

	it('la vue publique du catalogue reste en security_invoker', () => {
		const sql = allSql();
		const view = sql.match(/create\s+(?:or\s+replace\s+)?view\s+public\.fight_catalogue[\s\S]*?\bas\b/i)?.[0] ?? '';
		expect(view.length).toBeGreaterThan(0);
		expect(view).toMatch(/security_invoker\s*=\s*true/i);
	});
});
