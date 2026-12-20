import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '../..');

type Connection = { args: string[]; stop?: () => void };

function runPsql(args: string[], input?: string) {
	const result = spawnSync('psql', ['-X', '-v', 'ON_ERROR_STOP=1', '-q', '-At', ...args], {
		input,
		encoding: 'utf8',
		maxBuffer: 64 * 1024 * 1024
	});
	if (result.error) throw result.error;
	if (result.status !== 0) {
		throw new Error(`psql a échoué (code ${result.status}) :\n${result.stderr || result.stdout}`);
	}
	return result.stdout.trim();
}

function startTempPostgres(): Connection {
	if (!existsSync('/usr/bin/initdb') && !existsSync('/usr/local/bin/initdb')) {
		const path = process.env.PATH ?? '';
		const found = path.split(':').some((dir) => existsSync(join(dir, 'initdb')));
		if (!found) throw new Error('PostgreSQL est requis pour test:db (initdb/psql absents). Fournis TEST_DATABASE_URL pour utiliser un serveur existant.');
	}
	const base = mkdtempSync(join(tmpdir(), 'dfdb-'));
	const dataDir = join(base, 'data');
	const socketDir = join(base, 'sock');
	const logFile = join(base, 'postgres.log');
	let started = false;
	const stopCluster = () => {
		if (started) {
			try {
				execFileSync('pg_ctl', ['-D', dataDir, '-m', 'immediate', 'stop'], { stdio: 'ignore' });
			} catch {
				// Arrêt au mieux.
			}
			started = false;
		}
		rmSync(base, { recursive: true, force: true });
	};
	try {
		execFileSync('initdb', ['-D', dataDir, '-A', 'trust', '-U', 'postgres', '--no-locale', '--encoding=UTF8', '--auth-local=trust', '--auth-host=trust'], {
			stdio: ['ignore', 'ignore', 'pipe']
		});
		mkdirSync(socketDir, { recursive: true });
		const port = 55432;
		execFileSync('pg_ctl', ['-D', dataDir, '-l', logFile, '-o', `-k ${socketDir} -p ${port} -c listen_addresses='' -c fsync=off -c synchronous_commit=off -c full_page_writes=off`, '-w', 'start'], {
			stdio: ['ignore', 'ignore', 'pipe']
		});
		started = true;
		const adminArgs = ['-h', socketDir, '-p', String(port), '-U', 'postgres', '-d', 'postgres'];
		runPsql(adminArgs, 'create database dofight_test;');
		return {
			args: ['-h', socketDir, '-p', String(port), '-U', 'postgres', '-d', 'dofight_test'],
			stop: stopCluster
		};
	} catch (failure) {
		stopCluster();
		throw failure;
	}
}

export class TestDatabase {
	private connection: Connection | null = null;

	start() {
		try {
			const url = process.env.TEST_DATABASE_URL;
			if (url) {
				this.connection = { args: ['-d', url] };
				const existing = this.query(`select count(*) from information_schema.tables where table_schema = 'public' and table_name = 'classes'`);
				if (Number(existing) > 0) {
					throw new Error('TEST_DATABASE_URL doit pointer vers une base vide et jetable (la table public.classes existe déjà).');
				}
			} else {
				this.connection = startTempPostgres();
			}
			this.runFile(join(ROOT, 'tests/db/bootstrap.sql'));
			const migrationDir = join(ROOT, 'supabase/migrations');
			for (const file of readdirSync(migrationDir)
				.filter((name) => name.endsWith('.sql'))
				.sort()) {
				let script = readFileSync(join(migrationDir, file), 'utf8');
				// Le substitut cron (tests/db/bootstrap.sql) remplace l'installation de pg_cron.
				script = script.replace(/create extension if not exists pg_cron;/i, '-- pg_cron remplacé par le substitut cron de tests/db/bootstrap.sql');
				this.run(script, `migration ${file}`);
			}
		} catch (failure) {
			this.stop();
			throw failure;
		}
	}

	private get args() {
		if (!this.connection) throw new Error('Base de test non démarrée.');
		return this.connection.args;
	}

	run(script: string, label = 'requête SQL') {
		try {
			return runPsql(this.args, script);
		} catch (failure) {
			throw new Error(`${label} : ${(failure as Error).message}`, { cause: failure });
		}
	}

	runFile(path: string, label = path) {
		return this.run(readFileSync(path, 'utf8'), label);
	}

	query(sql: string) {
		return this.run(sql);
	}

	stop() {
		this.connection?.stop?.();
		this.connection = null;
	}
}

export function beginRollback(script: string) {
	return `begin;\n${script}\nrollback;`;
}
