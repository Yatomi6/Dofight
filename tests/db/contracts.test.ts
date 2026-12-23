import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { beginRollback, TestDatabase } from './harness.js';

const db = new TestDatabase();

const USER_A = '11111111-1111-4111-8111-111111111111';
const USER_B = '22222222-2222-4222-8222-222222222222';
const ADMIN = '33333333-3333-4333-8333-333333333333';
const MODERATOR = '44444444-4444-4444-8444-444444444444';

const usersAndCatalogue = `
insert into auth.users (id, email) values
  ('${USER_A}', 'a@example.test'),
  ('${USER_B}', 'b@example.test'),
  ('${ADMIN}', 'admin@example.test');
insert into public.profiles (id, display_name) values
  ('${USER_A}', 'Auteur A'),
  ('${USER_B}', 'Auteur B'),
  ('${ADMIN}', 'Admin Test');
insert into public.admin_users (id) values ('${ADMIN}');
insert into public.encounters (id, title, kind, level) values
  ('donjon-test', 'Donjon test', 'Donjon', 200),
  ('quete-test', 'Quête test', 'Quête', 100);
insert into public.achievements (id, encounter_id, name) values
  ('succes-test', 'donjon-test', 'Succès test');
insert into public.bosses (id, encounter_id, name) values
  ('boss-test', 'donjon-test', 'Boss test');
`;

const moderationSetup = `
${usersAndCatalogue}
insert into auth.users (id, email) values ('${MODERATOR}', 'modo@example.test');
insert into public.profiles (id, display_name) values ('${MODERATOR}', 'Modérateur Test');
insert into public.moderator_users (id) values ('${MODERATOR}');
`;

function fightFixture(id: string, published = true, author = USER_A, createdAt = 'now()', gameVersion = '3.8.4.9') {
	return `
insert into public.fights (id, encounter_id, author_id, turns, duration_seconds, video_url, description, game_version, published, created_at)
values ('${id}', 'donjon-test', '${author}', 5, 120, 'https://example.test/video', 'Description du combat ${id}', '${gameVersion}', ${published}, ${createdAt});
`;
}

function asRole(role: 'anon' | 'authenticated', sub: string | null = null) {
	const claim = sub ? `select set_config('request.jwt.claim.sub', '${sub}', true);` : "select set_config('request.jwt.claim.sub', '', true);";
	return `reset role;\nset local role ${role};\n${claim}\n`;
}

function expectOk(script: string) {
	const result = db.run(`${beginRollback(`${script}\nselect 'OK';`)}`);
	expect(result.split('\n').at(-1)).toBe('OK');
}

function lastLine(script: string) {
	const result = db.run(beginRollback(script));
	return result.split('\n').at(-1) ?? '';
}

beforeAll(() => {
	db.start();
});

afterAll(() => {
	db.stop();
});

describe('contrat PostgreSQL réel', () => {
	it('applique toutes les migrations et protège la vue publique', () => {
		const tables = db.query("select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity");
		expect(Number(tables)).toBeGreaterThan(10);
		const view = db.query("select reloptions::text from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname = 'fight_catalogue'");
		expect(view).toContain('security_invoker=true');
	});

	it('active la RLS sur toutes les tables publiques et un search_path sur chaque fonction security definer', () => {
		const withoutRls = db.query("select string_agg(c.relname, ',') from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity");
		expect(withoutRls).toBe('');
		const withoutSearchPath = db.query(`
			select string_agg(p.proname, ',')
			from pg_proc p
			join pg_namespace n on n.oid = p.pronamespace
			where n.nspname = 'public'
				and p.prosecdef
				and not exists (
					select 1 from unnest(coalesce(p.proconfig, '{}'::text[])) cfg
					where cfg like 'search_path=%'
				)
		`);
		expect(withoutSearchPath).toBe('');
	});

	it('accorde les droits RPC aux seuls rôles prévus', () => {
		const grants = JSON.parse(
			db.query(`
				select json_build_object(
					'anonCreate', has_function_privilege('anon', 'public.create_fight(text, integer, integer, text, text, text, jsonb, text[])', 'execute'),
					'authCreate', has_function_privilege('authenticated', 'public.create_fight(text, integer, integer, text, text, text, jsonb, text[])', 'execute'),
					'authAssert', has_function_privilege('authenticated', 'public.assert_fight_payload(text, integer, integer, text, text, text, jsonb, text[])', 'execute'),
					'authInsertFight', has_table_privilege('authenticated', 'public.fights', 'insert'),
					'anonReportsRead', has_table_privilege('anon', 'public.fight_reports', 'select'),
					'anonDeleteAccount', has_function_privilege('anon', 'public.delete_own_account()', 'execute'),
					'authDeleteAccount', has_function_privilege('authenticated', 'public.delete_own_account()', 'execute'),
					'authIsAdminWithParam', has_function_privilege('authenticated', 'public.is_admin(uuid)', 'execute')
				)::text
			`)
		) as Record<string, boolean>;
		expect(grants).toEqual({
			anonCreate: false,
			authCreate: true,
			authAssert: false,
			authInsertFight: false,
			anonReportsRead: false,
			anonDeleteAccount: false,
			authDeleteAccount: true,
			authIsAdminWithParam: false
		});
	});

	it('filtre les brouillons et les profils privés pour un visiteur anonyme', () => {
		const output = lastLine(`
			${usersAndCatalogue}
			${fightFixture('combat-public', true)}
			${fightFixture('combat-brouillon', false)}
			${asRole('anon')}
			select json_build_object(
				'catalogue', (select count(*) from public.fight_catalogue where id in ('combat-public', 'combat-brouillon')),
				'profiles', (select count(*) from public.profiles where id in ('${USER_A}', '${USER_B}')),
				'versions', public.get_library_game_versions()
			)::text;
		`);
		expect(JSON.parse(output)).toEqual({ catalogue: 1, profiles: 1, versions: ['3.8.4.9'] });
	});

	it('limite la modification des profils à son propre compte et aux colonnes autorisées', () => {
		const output = lastLine(`
			${usersAndCatalogue}
			${fightFixture('combat-public', true)}
			${asRole('authenticated', USER_A)}
			do $$
			declare v_rows integer;
			begin
				update public.profiles set bio = 'Bio A', links = '[{"label":"Site","url":"https://example.test/a"}]'::jsonb where id = '${USER_A}';
				get diagnostics v_rows = row_count;
				if v_rows <> 1 then raise exception 'OWN_UPDATE_FAILED'; end if;
				update public.profiles set display_name = 'Usurpé' where id = '${USER_B}';
				get diagnostics v_rows = row_count;
				if v_rows <> 0 then raise exception 'OTHER_UPDATE_ALLOWED'; end if;
				begin
					insert into public.profiles (id, display_name) values ('${USER_B}', 'Autre');
					raise exception 'OTHER_INSERT_ALLOWED';
				exception when insufficient_privilege then null;
				end;
				if exists (select 1 from public.profiles where id = '${USER_B}') then raise exception 'OTHER_PROFILE_VISIBLE'; end if;
				begin
					update public.profiles set avatar_url = 'https://example.test/avatar.png' where id = '${USER_A}';
					raise exception 'AVATAR_UPDATE_ALLOWED';
				exception when insufficient_privilege then null;
				end;
			end $$;
			reset role;
			select json_build_object(
				'otherName', (select display_name from public.profiles where id = '${USER_B}'),
				'ownBio', (select bio from public.profiles where id = '${USER_A}'),
				'ownLinks', (select links from public.profiles where id = '${USER_A}')
			)::text;
		`);
		expect(JSON.parse(output)).toEqual({ otherName: 'Auteur B', ownBio: 'Bio A', ownLinks: [{ label: 'Site', url: 'https://example.test/a' }] });
	});

	it('exécute le cycle de publication par RPC, refuse les données invalides et respecte la propriété', () => {
		expectOk(`
			${usersAndCatalogue}
			${asRole('authenticated', USER_A)}
			do $$
			declare
				v_id text;
				v_count integer;
				v_turns integer;
				v_participants jsonb := '[{"class_id":"cra","level":200,"stuff":"stuff"}]'::jsonb;
			begin
				begin
					insert into public.fights (id, encounter_id, author_id, turns, duration_seconds, video_url, description, game_version, published)
					values ('direct-write', 'donjon-test', '${USER_A}', 5, 120, 'https://example.test/video', 'Écriture directe', '3.8.4.9', true);
					raise exception 'DIRECT_WRITE_ALLOWED';
				exception when insufficient_privilege then null;
				end;
				v_id := public.create_fight('donjon-test', 5, 120, 'https://example.test/video', 'Description du combat', '3.8.4.9', v_participants, array['succes-test']);
				if v_id is null then raise exception 'CREATE_FAILED'; end if;
				perform set_config('test.fight_id', v_id, true);
				select count(*) into v_count from public.fight_catalogue where id = v_id;
				if v_count <> 1 then raise exception 'PUBLISHED_NOT_VISIBLE'; end if;
				select count(*) into v_count from public.fight_participants where fight_id = v_id;
				if v_count <> 1 then raise exception 'PARTICIPANT_MISSING'; end if;
				select count(*) into v_count from public.fight_achievements where fight_id = v_id and achievement_id = 'succes-test';
				if v_count <> 1 then raise exception 'ACHIEVEMENT_MISSING'; end if;
				begin
					perform public.create_fight('donjon-test', 5, 120, 'https://example.test/video', 'Autre description', '3.8.4.9', v_participants, '{}'::text[]);
					raise exception 'COOLDOWN_NOT_ENFORCED';
				exception when others then
					if sqlerrm <> 'RATE_COOLDOWN' then raise; end if;
				end;
				begin
					perform public.update_fight(v_id, 'donjon-test', 6, 130, 'https://example.test/video', 'Description modifiée', 'v3.8', v_participants, '{}'::text[]);
					raise exception 'INVALID_VERSION_ACCEPTED';
				exception when others then
					if sqlerrm <> 'INVALID_GAME_VERSION' then raise; end if;
				end;
				begin
					perform public.update_fight(v_id, 'donjon-test', 6, 130, 'https://example.test/video', 'Description modifiée', '3.8.4.9', '[{"class_id":"cra","level":201}]'::jsonb, '{}'::text[]);
					raise exception 'INVALID_LEVEL_ACCEPTED';
				exception when others then
					if sqlerrm <> 'INVALID_TEAM' then raise; end if;
				end;
				perform public.update_fight(v_id, 'donjon-test', 6, 130, 'https://example.test/video', 'Description modifiée', '3.8.4.9', '[{"class_id":"cra","level":199}]'::jsonb, '{}'::text[]);
				select turns into v_turns from public.fight_catalogue where id = v_id;
				if v_turns <> 6 then raise exception 'UPDATE_NOT_APPLIED'; end if;
			end $$;
			${asRole('authenticated', USER_B)}
			do $$
			declare
				v_id text := current_setting('test.fight_id', true);
				v_participants jsonb := '[{"class_id":"cra","level":200}]'::jsonb;
			begin
				begin
					perform public.update_fight(v_id, 'donjon-test', 7, 140, 'https://example.test/video', 'Modification interdite', '3.8.4.9', v_participants, '{}'::text[]);
					raise exception 'FORBIDDEN_NOT_ENFORCED';
				exception when others then
					if sqlerrm <> 'FORBIDDEN' then raise; end if;
				end;
			end $$;
			${asRole('authenticated', USER_A)}
			do $$
			declare
				v_id text := current_setting('test.fight_id', true);
				v_rows integer;
			begin
				delete from public.fights where id = v_id;
				get diagnostics v_rows = row_count;
				if v_rows <> 1 then raise exception 'DELETE_FAILED'; end if;
			end $$;
			reset role;
			do $$
			begin
				if exists (select 1 from public.fights where id = current_setting('test.fight_id', true)) then raise exception 'FIGHT_NOT_DELETED'; end if;
				if exists (select 1 from public.fight_participants where fight_id = current_setting('test.fight_id', true)) then raise exception 'PARTICIPANT_NOT_DELETED'; end if;
			end $$;
		`);
	});

	it('applique suivis, favoris et notifications avec la RLS', () => {
		expectOk(`
			${usersAndCatalogue}
			${asRole('authenticated', USER_B)}
			insert into public.author_follows (follower_id, author_id) values ('${USER_B}', '${USER_A}');
			do $$
			begin
				begin
					insert into public.author_follows (follower_id, author_id) values ('${USER_B}', '${USER_B}');
					raise exception 'SELF_FOLLOW_ALLOWED';
				exception when check_violation or insufficient_privilege then null;
				end;
				if (select count(*) from public.author_follows) <> 1 then raise exception 'FOLLOW_NOT_VISIBLE'; end if;
			end $$;
			${asRole('anon')}
			do $$
			begin
				if public.get_author_follower_count('${USER_A}') <> 1 then raise exception 'FOLLOWER_COUNT'; end if;
			end $$;
			reset role;
			select set_config('request.jwt.claim.sub', '', true);
			${fightFixture('combat-social', true)}
			${asRole('authenticated', USER_B)}
			do $$
			declare v_count integer;
			begin
				select count(*) into v_count from public.user_notifications where type = 'new_fight' and changes = '{}'::text[];
				if v_count <> 1 then raise exception 'NEW_FIGHT_NOTIFICATION'; end if;
				insert into public.fight_favorites (user_id, fight_id) values ('${USER_B}', 'combat-social');
				select count(*) into v_count from public.fight_favorites where fight_id = 'combat-social';
				if v_count <> 1 then raise exception 'FAVORITE_NOT_VISIBLE'; end if;
			end $$;
			${asRole('anon')}
			do $$
			begin
				if public.get_fight_favorite_count('combat-social') <> 1 then raise exception 'FAVORITE_COUNT'; end if;
			end $$;
			${asRole('authenticated', USER_A)}
			do $$
			declare v_count integer;
			begin
				if (select count(*) from public.fight_favorites) <> 0 then raise exception 'OTHER_FAVORITE_VISIBLE'; end if;
				perform public.update_fight('combat-social', 'donjon-test', 6, 130, 'https://example.test/video', 'Description modifiée', '3.8.4.9', '[{"class_id":"cra","level":200}]'::jsonb, '{}'::text[]);
				if (select count(*) from public.user_notifications) <> 0 then raise exception 'OTHER_NOTIFICATION_VISIBLE'; end if;
			end $$;
			${asRole('authenticated', USER_B)}
			do $$
			declare v_rows integer;
			begin
				if not exists (select 1 from public.user_notifications where type = 'fight_updated' and 'turns' = any(changes)) then raise exception 'UPDATE_NOTIFICATION_MISSING'; end if;
				update public.user_notifications set read_at = now();
				get diagnostics v_rows = row_count;
				if v_rows <> 2 then raise exception 'NOTIFICATION_MARK_READ'; end if;
			end $$;
			${asRole('authenticated', USER_A)}
			do $$
			declare v_rows integer;
			begin
				update public.user_notifications set read_at = null;
				get diagnostics v_rows = row_count;
				if v_rows <> 0 then raise exception 'OTHER_NOTIFICATION_UPDATE'; end if;
			end $$;
		`);
	});

	it('gère les signalements, l’administration et l’anonymisation à la suppression du compte', () => {
		expectOk(`
			${usersAndCatalogue}
			${fightFixture('combat-public', true)}
			${fightFixture('combat-brouillon', false)}
			${asRole('authenticated', USER_B)}
			insert into public.fight_reports (fight_id, reporter_id, reason, reasons, message)
			values ('combat-public', '${USER_B}', 'spam', array['spam'], 'Message de test');
			do $$
			declare v_rows integer;
			begin
				if (select count(*) from public.fight_reports) <> 1 then raise exception 'REPORTER_READ'; end if;
				update public.fight_reports set status = 'resolved';
				get diagnostics v_rows = row_count;
				if v_rows <> 0 then raise exception 'REPORTER_UPDATE_ALLOWED'; end if;
				begin
					insert into public.fight_reports (fight_id, reporter_id, reason, reasons, message)
					values ('combat-brouillon', '${USER_B}', 'spam', array['spam'], 'Brouillon');
					raise exception 'UNPUBLISHED_REPORT_ALLOWED';
				exception when insufficient_privilege then null;
				end;
			end $$;
			${asRole('authenticated', USER_A)}
			do $$
			begin
				if (select count(*) from public.fight_reports) <> 0 then raise exception 'AUTHOR_READ_REPORTS'; end if;
			end $$;
			${asRole('authenticated', ADMIN)}
			do $$
			declare v_rows integer;
			begin
				if (select count(*) from public.fight_reports) <> 1 then raise exception 'ADMIN_READ'; end if;
				update public.fight_reports set status = 'resolved', resolved_at = now(), resolved_by = '${ADMIN}' where fight_id = 'combat-public';
				get diagnostics v_rows = row_count;
				if v_rows <> 1 then raise exception 'ADMIN_UPDATE'; end if;
			end $$;
			${asRole('authenticated', USER_B)}
			do $$ begin perform public.delete_own_account(); end $$;
			reset role;
			do $$
			begin
				if exists (select 1 from auth.users where id = '${USER_B}') then raise exception 'USER_NOT_DELETED'; end if;
				if exists (select 1 from public.profiles where id = '${USER_B}') then raise exception 'PROFILE_NOT_DELETED'; end if;
				if not exists (select 1 from public.fight_reports where fight_id = 'combat-public' and reporter_id is null) then raise exception 'REPORT_NOT_ANONYMIZED'; end if;
				if not exists (select 1 from public.fights where id = 'combat-public' and author_id = '${USER_A}') then raise exception 'AUTHOR_FIGHT_DELETED'; end if;
			end $$;
			${asRole('authenticated', ADMIN)}
			do $$ begin perform public.delete_own_account(); end $$;
			reset role;
			do $$
			begin
				if exists (select 1 from auth.users where id = '${ADMIN}') then raise exception 'ADMIN_NOT_DELETED'; end if;
				if exists (select 1 from public.admin_users where id = '${ADMIN}') then raise exception 'ADMIN_ROW_NOT_DELETED'; end if;
				if exists (select 1 from public.admin_audit_log where table_name = 'admin_users' and action = 'DELETE') then raise exception 'ADMIN_DELETE_AUDITED'; end if;
			end $$;
		`);
	});

	it('encadre filtres enregistrés, soutien, bannissements et journal d’audit par la RLS', () => {
		expectOk(`
			${usersAndCatalogue}
			delete from public.support_entries;
			insert into public.support_entries (kind, title, description, url, active)
			values
				('link', 'Soutien actif', 'Visible', 'https://example.test/actif', true),
				('link', 'Soutien inactif', 'Masqué', 'https://example.test/inactif', false);
			${asRole('anon')}
			do $$
			begin
				if (select count(*) from public.support_entries) <> 1 then raise exception 'PUBLIC_SUPPORT_READ'; end if;
				if exists (select 1 from public.support_entries where title = 'Soutien inactif') then raise exception 'INACTIVE_SUPPORT_VISIBLE'; end if;
			end $$;
			${asRole('authenticated', USER_A)}
			do $$
			declare
				v_id uuid;
				v_rows integer;
				v_name text;
				v_query text;
				v_summary text;
				i integer;
			begin
				if (select count(*) from public.saved_filters) <> 0 then raise exception 'EMPTY_FILTERS'; end if;
				insert into public.saved_filters (user_id, name, query, summary)
				values ('${USER_A}', '  Mon filtre  ', '  q=cra  ', '  résumé  ') returning id into v_id;
				select name, query, summary into v_name, v_query, v_summary from public.saved_filters where id = v_id;
				if v_name <> 'Mon filtre' or v_query <> 'q=cra' or v_summary <> 'résumé' then raise exception 'FILTER_NOT_TRIMMED'; end if;
				perform set_config('test.saved_filter_id', v_id::text, true);
				begin
					insert into public.saved_filters (user_id, name, query) values ('${USER_B}', 'Filtre B', 'q=iop');
					raise exception 'OTHER_FILTER_INSERT_ALLOWED';
				exception when others then
					if sqlerrm <> 'AUTH_REQUIRED' then raise; end if;
				end;
				begin
					insert into public.saved_filters (user_id, name, query) values ('${USER_A}', '   ', 'q=iop');
					raise exception 'EMPTY_FILTER_NAME_ALLOWED';
				exception when others then
					if sqlerrm <> 'INVALID_NAME' then raise; end if;
				end;
				begin
					insert into public.saved_filters (user_id, name, query) values ('${USER_A}', 'Sans requête', '   ');
					raise exception 'EMPTY_FILTER_QUERY_ALLOWED';
				exception when others then
					if sqlerrm <> 'EMPTY_FILTER' then raise; end if;
				end;
				for i in 2..30 loop
					insert into public.saved_filters (user_id, name, query) values ('${USER_A}', 'Filtre ' || i, 'q=cra&n=' || i);
				end loop;
				begin
					insert into public.saved_filters (user_id, name, query) values ('${USER_A}', 'Filtre en trop', 'q=cra');
					raise exception 'FILTER_LIMIT_NOT_ENFORCED';
				exception when others then
					if sqlerrm <> 'LIMIT_REACHED' then raise; end if;
				end;
				delete from public.saved_filters where id = v_id;
				get diagnostics v_rows = row_count;
				if v_rows <> 1 then raise exception 'OWN_FILTER_DELETE'; end if;
				begin
					insert into public.support_entries (kind, title, url) values ('link', 'Soutien interdit', 'https://example.test/interdit');
					raise exception 'NON_ADMIN_SUPPORT_INSERT';
				exception when insufficient_privilege then null;
				end;
				if (select count(*) from public.support_entries) <> 1 then raise exception 'NON_ADMIN_SUPPORT_READ'; end if;
				if (select count(*) from public.admin_audit_log) <> 0 then raise exception 'NON_ADMIN_AUDIT_READ'; end if;
			end $$;
			${asRole('authenticated', USER_B)}
			do $$
			declare v_rows integer;
			begin
				if (select count(*) from public.saved_filters) <> 0 then raise exception 'OTHER_FILTER_VISIBLE'; end if;
				delete from public.saved_filters where id = current_setting('test.saved_filter_id', true)::uuid;
				get diagnostics v_rows = row_count;
				if v_rows <> 0 then raise exception 'OTHER_FILTER_DELETE'; end if;
				begin
					insert into public.saved_filters (user_id, name, query) values ('${USER_A}', 'Usurpé', 'q=iop');
					raise exception 'OTHER_FILTER_INSERT';
				exception when others then
					if sqlerrm <> 'AUTH_REQUIRED' then raise; end if;
				end;
			end $$;
			reset role;
			insert into public.banned_users (user_id, reason, banned_by) values ('${USER_B}', 'Raison de test', '${ADMIN}');
			${asRole('authenticated', USER_B)}
			do $$
			declare v_rows integer;
			begin
				if (select count(*) from public.banned_users) <> 1 then raise exception 'BANNED_SELF_READ'; end if;
				update public.banned_users set reason = 'Auto-modifié';
				get diagnostics v_rows = row_count;
				if v_rows <> 0 then raise exception 'BANNED_SELF_UPDATE'; end if;
			end $$;
			${asRole('authenticated', USER_A)}
			do $$
			declare v_rows integer;
			begin
				if (select count(*) from public.banned_users) <> 0 then raise exception 'OTHER_BANNED_VISIBLE'; end if;
				begin
					insert into public.banned_users (user_id, reason) values ('${USER_A}', 'Interdit');
					raise exception 'NON_ADMIN_BAN_INSERT';
				exception when insufficient_privilege then null;
				end;
				delete from public.banned_users;
				get diagnostics v_rows = row_count;
				if v_rows <> 0 then raise exception 'NON_ADMIN_BAN_DELETE'; end if;
			end $$;
			${asRole('authenticated', ADMIN)}
			do $$
			declare
				v_id uuid;
				v_rows integer;
			begin
				if (select count(*) from public.banned_users) <> 1 then raise exception 'ADMIN_BANNED_READ'; end if;
				insert into public.banned_users (user_id, reason, banned_by) values ('${USER_A}', 'Bannissement admin', '${ADMIN}');
				update public.banned_users set reason = 'Bannissement modifié' where user_id = '${USER_A}';
				delete from public.banned_users where user_id = '${USER_A}';
				get diagnostics v_rows = row_count;
				if v_rows <> 1 then raise exception 'ADMIN_BAN_DELETE'; end if;
				insert into public.support_entries (kind, title, url) values ('link', 'Soutien admin', 'https://example.test/admin') returning id into v_id;
				update public.support_entries set title = 'Soutien admin modifié' where id = v_id;
				if (select count(*) from public.support_entries) <> 3 then raise exception 'ADMIN_SUPPORT_READ'; end if;
				if (select count(*) from public.support_entries where active) <> 2 then raise exception 'ADMIN_SUPPORT_UPDATE'; end if;
				if (select count(*) from public.admin_audit_log where table_name = 'support_entries' and row_id = v_id::text and action = 'INSERT') <> 1 then raise exception 'AUDIT_SUPPORT_INSERT'; end if;
				if (select count(*) from public.admin_audit_log where table_name = 'support_entries' and row_id = v_id::text and action = 'UPDATE') <> 1 then raise exception 'AUDIT_SUPPORT_UPDATE'; end if;
				if (select count(*) from public.admin_audit_log where table_name = 'banned_users' and action = 'DELETE') <> 1 then raise exception 'AUDIT_BAN_DELETE'; end if;
			end $$;
			${asRole('anon')}
			do $$
			begin
				if (select count(*) from public.support_entries) <> 2 then raise exception 'PUBLIC_SUPPORT_AFTER_UPDATE'; end if;
			end $$;
		`);
	});

	it('encadre les contributions guides par la RLS, la validation et les limites anti-spam', () => {
		expectOk(`
			${usersAndCatalogue}
			${asRole('authenticated', USER_A)}
			insert into public.guide_entries (target_type, target_id, kind, title, body, url, author_id)
			values ('dungeon', 'donjon-test', 'tip', '  Titre  ', '  Contenu assez long  ', null, '${USER_A}');
			do $$
			declare
				v_title text;
				v_body text;
				v_rows integer;
				i integer;
			begin
				select title, body into v_title, v_body from public.guide_entries where target_type = 'dungeon' and target_id = 'donjon-test';
				if v_title <> 'Titre' or v_body <> 'Contenu assez long' then raise exception 'NOT_TRIMMED'; end if;
				begin
					insert into public.guide_entries (target_type, target_id, kind, title, body, url, author_id)
					values ('dungeon', 'donjon-test', 'tip', 'Court', 'court', null, '${USER_A}');
					raise exception 'SHORT_BODY_ALLOWED';
				exception when check_violation then null;
				end;
				begin
					insert into public.guide_entries (target_type, target_id, kind, title, body, url, author_id)
					values ('dungeon', 'donjon-test', 'tip', 'Titre', 'Contenu assez long', null, '${USER_B}');
					raise exception 'OTHER_AUTHOR_ALLOWED';
				exception when others then
					if sqlerrm <> 'AUTH_REQUIRED' then raise; end if;
				end;
				begin
					insert into public.guide_entries (target_type, target_id, kind, title, body, url, author_id)
					values ('dungeon', 'inconnu', 'tip', 'Titre', 'Contenu assez long', null, '${USER_A}');
					raise exception 'UNKNOWN_TARGET_ALLOWED';
				exception when others then
					if sqlerrm <> 'TARGET_NOT_FOUND' then raise; end if;
				end;
				for i in 1..10 loop
					insert into public.guide_entries (target_type, target_id, kind, title, body, url, author_id)
					values ('class', 'cra', 'tip', 'Titre ' || i, 'Contenu suffisant ' || i, null, '${USER_A}');
				end loop;
				begin
					insert into public.guide_entries (target_type, target_id, kind, title, body, url, author_id)
					values ('class', 'cra', 'tip', 'Trop', 'Contenu suffisant trop', null, '${USER_A}');
					raise exception 'PER_TARGET_LIMIT';
				exception when others then
					if sqlerrm <> 'RATE_TARGET' then raise; end if;
				end;
				for i in 1..9 loop
					insert into public.guide_entries (target_type, target_id, kind, title, body, url, author_id)
					values ('achievement', 'succes-test', 'tip', 'Titre ' || i, 'Contenu suffisant ' || i, null, '${USER_A}');
				end loop;
				begin
					insert into public.guide_entries (target_type, target_id, kind, title, body, url, author_id)
					values ('achievement', 'succes-test', 'tip', 'Trop', 'Contenu suffisant trop', null, '${USER_A}');
					raise exception 'DAILY_LIMIT';
				exception when others then
					if sqlerrm <> 'RATE_DAILY' then raise; end if;
				end;
				delete from public.guide_entries where target_type = 'dungeon' and target_id = 'donjon-test';
				get diagnostics v_rows = row_count;
				if v_rows <> 1 then raise exception 'OWN_DELETE'; end if;
			end $$;
			${asRole('authenticated', USER_B)}
			do $$
			declare v_rows integer;
			begin
				delete from public.guide_entries where target_type = 'class' and target_id = 'cra';
				get diagnostics v_rows = row_count;
				if v_rows <> 0 then raise exception 'OTHER_DELETE_ALLOWED'; end if;
			end $$;
			${asRole('anon')}
			do $$
			begin
				if (select count(*) from public.guide_entries) <> 19 then raise exception 'PUBLIC_READ_COUNT'; end if;
			end $$;
		`);
	});

	it('valide les captures, le stockage et les timecodes', () => {
		expectOk(`
			${usersAndCatalogue}
			${fightFixture('combat-public', true)}
			${fightFixture('combat-brouillon', false)}
			${asRole('authenticated', USER_A)}
			-- Tester les contraintes internes sous le rôle de la RPC, en gardant auth.uid().
 reset role;
 insert into public.fight_screenshots (fight_id, storage_path, kind, caption, position)
			values ('combat-public', '${USER_A}/combat-public/1.png', 'autre', 'Capture 1', 0),
			       ('combat-public', '${USER_A}/combat-public/2.png', 'fin_combat', 'Fin', 1),
			       ('combat-brouillon', '${USER_A}/combat-brouillon/1.png', 'autre', 'Brouillon', 0);
			do $$
			declare
				v_count integer;
				i integer;
				v_result boolean;
			begin
				begin
					insert into public.fight_screenshots (fight_id, storage_path, kind, caption, position)
					values ('combat-public', '${USER_A}/combat-public/3.png', 'fin_combat', 'Fin bis', 2);
					raise exception 'DUPLICATE_END_ALLOWED';
				exception when unique_violation then null;
				end;
				begin
					insert into public.fight_screenshots (fight_id, storage_path, kind, caption, position)
					values ('combat-public', 'mauvais/chemin/4.png', 'autre', 'Chemin', 2);
					raise exception 'BAD_PATH_ALLOWED';
				exception when others then
					if sqlerrm <> 'INVALID_SCREENSHOT_PATH' then raise; end if;
				end;
				begin
					insert into public.fight_screenshots (fight_id, storage_path, kind, caption, position)
					values ('combat-public', '${USER_A}/combat-public/5.png', 'autre', repeat('x', 201), 2);
					raise exception 'LONG_CAPTION_ALLOWED';
				exception when check_violation then null;
				end;
				for i in 2..5 loop
					insert into public.fight_screenshots (fight_id, storage_path, kind, caption, position)
					values ('combat-public', '${USER_A}/combat-public/capture-' || i || '.png', 'autre', 'Capture ' || i, i);
				end loop;
				begin
					insert into public.fight_screenshots (fight_id, storage_path, kind, caption, position)
					values ('combat-public', '${USER_A}/combat-public/capture-6.png', 'autre', 'Trop', 6);
					raise exception 'SCREENSHOT_LIMIT_NOT_ENFORCED';
				exception when others then
					if sqlerrm <> 'SCREENSHOT_LIMIT' then raise; end if;
				end;
				select count(*) into v_count from public.fight_screenshots where fight_id = 'combat-public';
				if v_count <> 6 then raise exception 'PUBLIC_SCREENSHOT_COUNT'; end if;
				select count(*) into v_count from public.fight_screenshots where fight_id = 'combat-brouillon';
				if v_count <> 1 then raise exception 'OWNER_DRAFT_SCREENSHOT_READ'; end if;
				end $$;
 ${asRole('authenticated', USER_A)}
 do $$ begin
 if has_table_privilege(current_user,'public.fight_screenshots','insert') or has_table_privilege(current_user,'public.fight_screenshots','update') then raise exception 'DIRECT_METADATA';end if;
 for i in 1..12 loop
   insert into storage.objects(bucket_id,name) values('fight-screenshots',auth.uid()::text||'/pending/'||gen_random_uuid()::text||'.png');
 end loop;
 begin
   insert into storage.objects(bucket_id,name) values('fight-screenshots',auth.uid()::text||'/pending/'||gen_random_uuid()::text||'.png');
   raise exception 'STORAGE_LIMIT_NOT_ENFORCED';
 exception when insufficient_privilege then null;
 end;
 insert into public.fight_timestamps (fight_id, author_id, title, label, seconds, status)
				values ('combat-public', '${USER_A}', 'Tours', 'Tour 1', 30, 'approved');
			end $$;
			${asRole('authenticated', USER_B)}
			do $$
			begin
				begin
					insert into storage.objects (bucket_id, name) values ('fight-screenshots', '${USER_A}/combat-public/autre.png');
					raise exception 'FOREIGN_FOLDER_ALLOWED';
				exception when insufficient_privilege then null;
				end;
				insert into public.fight_timestamps (fight_id, author_id, title, label, seconds, status)
				values ('combat-public', '${USER_B}', 'Tours', 'Tour 2', 60, 'pending');
				begin
					insert into public.fight_timestamps (fight_id, author_id, title, label, seconds, status)
					values ('combat-public', '${USER_B}', 'Tours', 'Tour 3', 90, 'approved');
					raise exception 'DIRECT_APPROVAL_ALLOWED';
				exception when insufficient_privilege then null;
				end;
			end $$;
			${asRole('anon')}
			do $$
			begin
				if (select count(*) from public.fight_screenshots) <> 6 then raise exception 'PUBLIC_SCREENSHOT_READ'; end if;
				if (select count(*) from public.fight_timestamps) <> 1 then raise exception 'PUBLIC_TIMESTAMP_READ'; end if;
			end $$;
			${asRole('authenticated', USER_A)}
			do $$
			declare v_rows integer;
			begin
				if (select count(*) from public.fight_timestamps) < 2 then raise exception 'OWNER_TIMESTAMP_READ'; end if;
				update public.fight_timestamps set status = 'approved' where author_id = '${USER_B}';
				get diagnostics v_rows = row_count;
				if v_rows <> 1 then raise exception 'OWNER_CANNOT_APPROVE'; end if;
			end $$;
		`);
	});

	it('calcule les badges, le palmarès et les modèles de lecture publics', () => {
		const output = lastLine(`
			${usersAndCatalogue}
			${fightFixture('f-fast', true, USER_A, "now() - interval '3 days'")}
			${fightFixture('f-group', true, USER_A, "now() - interval '2 days'")}
			${fightFixture('f-slow', true, USER_A, "now() - interval '1 day'", '3.8.3.6')}
			${fightFixture('f-draft', false, USER_A, 'now()')}
			insert into public.fight_participants (fight_id, position, class_id, level) values
				('f-fast', 1, 'cra', 200),
				('f-group', 1, 'cra', 190),
				('f-group', 2, 'iop', 200),
				('f-slow', 1, 'cra', 180),
				('f-draft', 1, 'cra', 1);
			insert into public.fight_achievements (fight_id, achievement_id, encounter_id)
			values ('f-fast', 'succes-test', 'donjon-test');
			${asRole('anon')}
			do $$
			declare
				v jsonb;
				v_class jsonb;
			begin
				v := public.get_dungeon_badges('donjon-test');
				if v->'general'->'fastest'->>'fight_id' <> 'f-fast' then raise exception 'FASTEST'; end if;
				if v->'general'->'fastest_solo'->>'fight_id' <> 'f-fast' then raise exception 'FASTEST_SOLO'; end if;
				if v->'general'->'lowest_level_solo'->>'fight_id' <> 'f-slow' then raise exception 'LOWEST_SOLO'; end if;
				if v->'general'->'fewest_turns_solo'->>'fight_id' <> 'f-fast' then raise exception 'FEWEST_TURNS_SOLO'; end if;
				if v->'general'->'fewest_turns_group'->>'fight_id' <> 'f-group' then raise exception 'FEWEST_TURNS_GROUP'; end if;
				if jsonb_array_length(v->'classes') <> 1 then raise exception 'CLASS_COUNT'; end if;
				select elem into v_class from jsonb_array_elements(v->'classes') elem where elem->>'class_id' = 'cra';
				if v_class->'fastest'->>'fight_id' <> 'f-fast' then raise exception 'CLASS_FASTEST'; end if;
				if v_class->'lowest_level'->>'fight_id' <> 'f-slow' then raise exception 'CLASS_LOWEST'; end if;
				if v_class->'fewest_turns'->>'fight_id' <> 'f-fast' then raise exception 'CLASS_FEWEST_TURNS'; end if;
				if not exists (
					select 1 from jsonb_array_elements(public.get_all_dungeon_badges()) b
					where b->>'encounter_id' = 'donjon-test' and b->>'badge_type' = 'fastest' and b->>'fight_id' = 'f-fast'
				) then raise exception 'ALL_BADGES'; end if;
				if not exists (
					select 1 from jsonb_array_elements(public.get_all_dungeon_badges()) b
					where b->>'fight_id' = 'f-fast' and b->>'game_version' = '3.8.4.9'
				) then raise exception 'BADGE_GAME_VERSION'; end if;
				if public.get_library_game_versions() <> '["3.8.4.9", "3.8.3.6"]'::jsonb then raise exception 'LIBRARY_VERSIONS'; end if;
				if (select fight_count from public.get_contributor_leaderboard('all') where author_id = '${USER_A}') <> 3 then raise exception 'LEADERBOARD'; end if;
				if (select count(*) from public.get_publication_activity('30d')) <> 30 then raise exception 'ACTIVITY_LENGTH'; end if;
				if jsonb_typeof(public.get_public_statistics()) <> 'object' then raise exception 'STATISTICS'; end if;
				if (select count(*) from public.search_dungeons('test', 10, 0) where id = 'donjon-test') <> 1 then raise exception 'SEARCH_DUNGEONS'; end if;
				if (select count(*) from public.list_public_achievements('', 60, 0) where id = 'succes-test') <> 1 then raise exception 'ACHIEVEMENTS_LIST'; end if;
				if public.count_public_achievements('') <> 1 then raise exception 'ACHIEVEMENTS_COUNT'; end if;
			end $$;
			reset role;
			select 'OK';
		`);
		expect(output).toBe('OK');
	});

	it('applique les modes de maintenance et les suspensions ciblées', () => {
		expectOk(`
			${usersAndCatalogue}
			${fightFixture('combat-public', true)}
			${asRole('anon')}
			do $$
			declare v_mode text;
			begin
				select maintenance_mode into v_mode from public.site_settings where id;
				if v_mode is null then raise exception 'SETTINGS_NOT_READABLE'; end if;
				begin
					update public.site_settings set global_message = 'test';
					raise exception 'ANON_SETTINGS_UPDATE';
				exception when insufficient_privilege then null;
				end;
			end $$;
			${asRole('authenticated', USER_A)}
			do $$
			declare v_rows integer;
			begin
				update public.site_settings set global_message = 'Usurpé';
				get diagnostics v_rows = row_count;
				if v_rows <> 0 then raise exception 'NON_ADMIN_SETTINGS_UPDATE'; end if;
			end $$;
			reset role;
			update public.site_settings set maintenance_mode = 'read_only';
			${asRole('authenticated', USER_A)}
			do $$
			begin
				begin
					insert into public.fight_favorites (user_id, fight_id) values ('${USER_A}', 'combat-public');
					raise exception 'READ_ONLY_FAVORITE_ALLOWED';
				exception when others then
					if sqlerrm <> 'SERVICE_READ_ONLY' then raise; end if;
				end;
				begin
					insert into public.saved_filters (user_id, name, query) values ('${USER_A}', 'Filtre', 'q=cra');
					raise exception 'READ_ONLY_FILTER_ALLOWED';
				exception when others then
					if sqlerrm <> 'SERVICE_READ_ONLY' then raise; end if;
				end;
				begin
					perform public.create_fight('donjon-test', 5, 120, 'https://example.test/video', 'Description du combat', '3.8.4.9', '[{"class_id":"cra","level":200}]'::jsonb, '{}'::text[]);
					raise exception 'READ_ONLY_CREATE_ALLOWED';
				exception when others then
					if sqlerrm <> 'SERVICE_READ_ONLY' then raise; end if;
				end;
			end $$;
			${asRole('authenticated', ADMIN)}
			do $$
			declare v_rows integer;
			begin
				update public.fights set published = false where id = 'combat-public';
				get diagnostics v_rows = row_count;
				if v_rows <> 1 then raise exception 'ADMIN_READ_ONLY_BLOCKED'; end if;
				update public.site_settings set maintenance_mode = 'normal';
				if (select maintenance_mode from public.site_settings where id) <> 'normal' then raise exception 'ADMIN_SETTINGS_UPDATE'; end if;
			end $$;
			reset role;
			do $$
			begin
				if (select count(*) from public.admin_audit_log where table_name = 'site_settings' and action = 'UPDATE') < 1 then raise exception 'AUDIT_SETTINGS'; end if;
				update public.site_settings set suspend_signups = true, suspend_publications = true, suspend_screenshots = true, suspend_ads = true;
			end $$;
			insert into auth.users (id, email) values ('44444444-4444-4444-8444-444444444444', 'nouveau@example.test');
			${asRole('authenticated', '44444444-4444-4444-8444-444444444444')}
			do $$
			begin
				begin
					insert into public.profiles (id, display_name) values ('44444444-4444-4444-8444-444444444444', 'Nouveau');
					raise exception 'SIGNUP_ALLOWED';
				exception when others then
					if sqlerrm <> 'SIGNUPS_SUSPENDED' then raise; end if;
				end;
			end $$;
			${asRole('authenticated', USER_A)}
			do $$
			declare v_rows integer;
			begin
				update public.profiles set bio = 'Bio pendant suspension' where id = '${USER_A}';
				get diagnostics v_rows = row_count;
				if v_rows <> 1 then raise exception 'PROFILE_EDIT_BLOCKED'; end if;
				begin
					perform public.create_fight('donjon-test', 5, 120, 'https://example.test/video', 'Description du combat', '3.8.4.9', '[{"class_id":"cra","level":200}]'::jsonb, '{}'::text[]);
					raise exception 'PUBLICATION_ALLOWED';
				exception when others then
					if sqlerrm <> 'PUBLICATIONS_SUSPENDED' then raise; end if;
				end;
				begin
					insert into public.fight_screenshots (fight_id, storage_path, kind, caption, position) values ('combat-public', '${USER_A}/combat-public/x.png', 'autre', 'Capture', 0);
					raise exception 'SCREENSHOT_ALLOWED';
				exception when others then
					if sqlstate <> '42501' then raise; end if;
				end;
				begin
					insert into storage.objects (bucket_id, name) values ('fight-screenshots', '${USER_A}/combat-public/x.png');
					raise exception 'STORAGE_ALLOWED';
				exception when others then
					if sqlerrm <> 'SCREENSHOTS_SUSPENDED' then raise; end if;
				end;
			end $$;
			reset role;
			delete from public.support_entries;
			insert into public.support_entries (kind, title, url) values ('link', 'Lien soutien', 'https://example.test/lien');
			insert into public.support_entries (kind, title, url, image_url) values ('ad', 'Annonce', 'https://example.test/pub', 'https://example.test/pub.png');
			${asRole('anon')}
			do $$
			begin
				if (select count(*) from public.support_entries) <> 1 then raise exception 'ADS_POLICY'; end if;
				if exists (select 1 from public.support_entries where kind = 'ad') then raise exception 'AD_VISIBLE_WHILE_SUSPENDED'; end if;
			end $$;
			reset role;
			update public.site_settings set suspend_ads = false;
			${asRole('anon')}
			do $$
			begin
				if (select count(*) from public.support_entries where kind = 'ad') <> 1 then raise exception 'AD_HIDDEN_AFTER_RESUME'; end if;
			end $$;
			reset role;
			update public.site_settings set suspend_signups = false, suspend_publications = false, suspend_screenshots = false, maintenance_mode = 'full';
			${asRole('authenticated', USER_A)}
			do $$
			begin
				begin
					insert into public.fight_favorites (user_id, fight_id) values ('${USER_A}', 'combat-public');
					raise exception 'FULL_WRITE_ALLOWED';
				exception when others then
					if sqlerrm <> 'SERVICE_MAINTENANCE' then raise; end if;
				end;
			end $$;
			reset role;
			update public.site_settings set maintenance_mode = 'normal';
		`);
	});
});

it('publie une seule fois, refuse une version périmée et reprend un retrait interrompu', () => {
	expectOk(`
 ${usersAndCatalogue}
 ${fightFixture('autre', true, USER_B)}
 ${asRole('authenticated', USER_A)}
 do $$
 declare
   token uuid:=gen_random_uuid(); path text:=auth.uid()::text||'/pending/'||gen_random_uuid()::text||'.png';
   fields jsonb:='{"p_encounter_id":"donjon-test","p_turns":5,"p_duration_seconds":120,"p_video_url":"https://example.test/video","p_description":"Description du combat","p_game_version":"3.8.4.9","p_participants":[{"class_id":"cra","level":200}],"p_achievement_ids":[]}';
   images jsonb:=jsonb_build_array(jsonb_build_object('path',path,'caption','Fin','kind','fin_combat','position',0));
   id1 text; rev uuid;
 begin
   insert into storage.objects(bucket_id,name,owner) values('fight-screenshots',path,auth.uid());
   id1:=public.save_publication(fields,token,null,images);
   if id1<>public.save_publication(fields,token,null,images) then raise exception 'DOUBLON';end if;
   if public.removable_capture(path) then raise exception 'FICHIER_LIE'; end if;
   select revision into rev from public.fights where id=id1;
   fields:=fields||jsonb_build_object('p_fight_id',id1,'p_turns',6);
   begin
     perform public.save_publication(fields,gen_random_uuid(),rev,'[{"path":"invalide"}]');
     raise exception 'FICHIER_INVALIDE_ACCEPTE';
   exception when others then if sqlerrm<>'INVALID_SCREENSHOT_PATH' then raise; end if; end;
   if not exists(select from public.fights where id=id1 and turns=5 and revision=rev) or not exists(select from public.fight_screenshots where storage_path=path) then raise exception 'PERTE'; end if;
   perform public.save_publication(fields,gen_random_uuid(),rev,null);
   begin
     perform public.save_publication(fields,gen_random_uuid(),rev,null);
     raise exception 'ECRASEMENT';
   exception when others then if sqlerrm<>'STALE_PUBLICATION' then raise; end if; end;
   if public.begin_account_deletion()<>jsonb_build_array(path) then raise exception 'INVENTAIRE';end if;
   begin perform public.delete_own_account(); raise exception 'SUPPRESSION_PREMATUREE';
   exception when others then if sqlerrm<>'STORAGE_PENDING' then raise;end if;end;
   if public.begin_account_deletion()<>jsonb_build_array(path) then raise exception 'REPRISE';end if;
   delete from storage.objects where name=path;
   perform public.delete_own_account();
   if not exists(select from public.fights where id='autre') then raise exception 'AUTRE_AUTEUR';end if;
 end $$;
 `);
});

it('partage le budget par compte et réouvre la fenêtre suivante', () => {
	expectOk(`
 ${usersAndCatalogue}
 ${asRole('authenticated', USER_A)}
 do $$ begin
 for i in 1..40 loop if not public.consume_write_budget(100) then raise exception 'QUOTA'; end if; end loop;
 if public.consume_write_budget(0) then raise exception 'LIMITE';end if;
 end $$;
 reset role;
 update public.write_budget set started=now()-interval '61 seconds';
 ${asRole('authenticated', USER_A)}
 do $$ begin if not public.consume_write_budget(1) or public.consume_write_budget(24000000) then raise exception 'VOLUME'; end if; end $$;
 `);
});

it('masque aussi le fichier, permet la republication et réserve le retrait motivé à l’administration', () => {
	expectOk(`
 ${usersAndCatalogue}
 ${fightFixture('visible')}
 ${asRole('authenticated', USER_A)}
 reset role; insert into storage.objects(bucket_id,name,owner) values('fight-screenshots','${USER_A}/visible/test.png',auth.uid());
 insert into public.fight_screenshots(id,fight_id,storage_path,kind,caption,position)
 values ('56789012-3456-4567-8123-456789012345','visible','${USER_A}/visible/test.png','autre','Test',0);
 ${asRole('anon')}
 do $$ begin if not exists(select from storage.objects) then raise exception 'LECTURE'; end if; end $$;
 reset role;
 update public.fights set published=false where id='visible';
 ${asRole('anon')}
 do $$ begin if exists(select from storage.objects) then raise exception 'FUITE'; end if; end $$;
 reset role;
 update public.fights set published=true where id='visible';
 ${asRole('authenticated', USER_B)}
 do $$ begin
 if not exists(select from storage.objects) then raise exception 'REPUBLICATION';end if;
 begin perform public.moderate_capture('visible','56789012-3456-4567-8123-456789012345','Test');
 raise exception 'RETRAIT_TIERS';
 exception when others then if sqlerrm<>'FORBIDDEN' then raise; end if;end;
 end $$;
 ${asRole('authenticated', ADMIN)}
 do $$ begin
 perform public.moderate_capture('visible','56789012-3456-4567-8123-456789012345','Test');
 if not exists(select from public.capture_moderation where reason='Test') then raise exception 'AUDIT';end if;
 end $$;
 ${asRole('anon')}
 do $$ begin if exists(select from storage.objects) then raise exception 'FUITE_APRES_RETRAIT'; end if; end $$;
 `);
});

it('regroupe les notifications et refuse l’envoi de captures après suspension', () => {
	expectOk(`
 ${usersAndCatalogue}
 ${fightFixture('edition')}
 insert into public.author_follows (follower_id,author_id) values ('${USER_B}','${USER_A}');
 ${asRole('authenticated', USER_A)}
 do $$ declare
   token uuid:=gen_random_uuid(); path text:=auth.uid()::text||'/pending/'||gen_random_uuid()::text||'.png';
   fields jsonb:='{"p_fight_id":"edition","p_encounter_id":"donjon-test","p_turns":6,"p_duration_seconds":120,"p_video_url":"https://example.test/video","p_description":"Description du combat","p_game_version":"3.8.4.9","p_participants":[{"class_id":"cra","level":200}],"p_achievement_ids":[]}';
   images jsonb:=jsonb_build_array(jsonb_build_object('path',path,'caption','Fin','kind','fin_combat','position',0));
   rev uuid;
 begin
   select revision into rev from public.fights where id='edition';
   insert into storage.objects(bucket_id,name,owner) values('fight-screenshots',path,auth.uid());
   perform public.save_publication(fields,token,rev,images);
   perform public.save_publication(fields,token,rev,images);
 end $$;
 ${asRole('authenticated', USER_B)}
 do $$ begin
 if (select count(*) from public.user_notifications where fight_id='edition')<>1 or
 not exists(select from public.user_notifications where fight_id='edition' and 'screenshots'=any(changes) and 'turns'=any(changes)) then raise exception 'NOTIFICATION'; end if;
 end $$;
 reset role;
 insert into public.banned_users(user_id,reason,banned_by) values('${USER_A}','Suspension','${ADMIN}');
 ${asRole('authenticated', USER_A)}
 do $$ begin
 begin
 insert into storage.objects(bucket_id,name,owner) values('fight-screenshots',auth.uid()::text||'/pending/'||gen_random_uuid()::text||'.png',auth.uid());
 raise exception 'ENVOI_SUSPENDU';
 exception when insufficient_privilege then null;end;
 end $$;
 `);
});

it('sépare les droits privés et publics pendant une suspension et après effacement', () => {
	expectOk(`
 ${usersAndCatalogue}
 ${fightFixture('tiers', true, USER_B)}
 ${fightFixture('personnel')}
 ${asRole('authenticated', USER_A)}
 insert into public.fight_timestamps(fight_id,author_id,title,label,seconds,status)
 values('tiers',auth.uid(),'Tours','Tour 1',10,'pending');
 insert into public.fight_favorites(fight_id,user_id) values('tiers',auth.uid());
 insert into public.author_follows(follower_id,author_id) values(auth.uid(),'${USER_B}');
 reset role;
 insert into public.banned_users(user_id,reason,banned_by) values('${USER_A}','Suspension','${ADMIN}');
 ${asRole('authenticated', USER_A)}
 do $$ begin
 if public.can_contribute() or public.is_admin() then raise exception 'DROITS_SUSPENDU';end if;
 update public.profiles set bio='test' where id=auth.uid();
 if found then raise exception 'PROFIL_SUSPENDU';end if;
 begin
   insert into public.fight_reports(fight_id,reporter_id,reason,reasons,message) values('tiers',auth.uid(),'spam',array['spam'],'message');
   raise exception 'SIGNALEMENT_SUSPENDU';
 exception when insufficient_privilege then null; when others then if sqlerrm<>'BANNED' then raise;end if;end;
 begin
   insert into public.fight_timestamps(fight_id,author_id,title,label,seconds,status) values('tiers',auth.uid(),'Tours','Tour 2',20,'pending');
   raise exception 'TIMECODE_SUSPENDU';
 exception when insufficient_privilege then null; when others then if sqlerrm<>'BANNED' then raise;end if;end;
 begin
   insert into public.guide_entries(target_type,target_id,kind,title,body,author_id) values('dungeon','donjon-test','tip','Titre','Contenu assez long',auth.uid());
   raise exception 'GUIDE_SUSPENDU';
 exception when insufficient_privilege then null; when others then if sqlerrm<>'BANNED' then raise;end if;end;
 begin
   perform public.create_fight('donjon-test',5,120,'https://example.test/video','Description du combat','3.8.4.9','[{"class_id":"cra","level":200}]','{}');
   raise exception 'PUBLICATION_SUSPENDUE';
 exception when others then if sqlerrm<>'BANNED' then raise;end if;end;
 delete from public.fight_favorites where user_id=auth.uid();
 if not found then raise exception 'RETRAIT_FAVORI';end if;
 delete from public.author_follows where follower_id=auth.uid();
 if not found then raise exception 'RETRAIT_SUIVI';end if;
 perform public.begin_account_deletion();
 perform public.delete_own_account();
 if public.can_contribute() or exists(select from public.account_removals) then raise exception 'JETON_RESIDUEL';end if;
 begin
   insert into public.fight_favorites(fight_id,user_id) values('tiers',auth.uid());
   raise exception 'ANCIEN_JETON';
 exception when others then if sqlerrm<>'ACCOUNT_PENDING' then raise;end if;end;
 end $$;
 reset role;
 do $$ begin
 if not exists(select from public.fight_timestamps where fight_id='tiers' and author_id is null) then raise exception 'ANONYMISATION';end if;
 if exists(select from auth.users where id='${USER_A}') then raise exception 'COMPTE_RESIDUEL';end if;
 end $$;
 `);
});

describe('confiance et modération (phase C)', () => {
	it('réserve les nouvelles RPC et tables aux rôles prévus', () => {
		const grants = JSON.parse(
			db.query(`
				select json_build_object(
					'anonRemovalRequest', has_function_privilege('anon', 'public.submit_removal_request(text, text, text, text, text, text)', 'execute'),
					'authRemovalRequest', has_function_privilege('authenticated', 'public.submit_removal_request(text, text, text, text, text, text)', 'execute'),
					'anonModerateWarn', has_function_privilege('anon', 'public.moderate_warn_user(uuid, text)', 'execute'),
					'authModerateWarn', has_function_privilege('authenticated', 'public.moderate_warn_user(uuid, text)', 'execute'),
					'anonIsModerator', has_function_privilege('anon', 'public.is_moderator(uuid)', 'execute'),
					'authIsModerator', has_function_privilege('authenticated', 'public.is_moderator(uuid)', 'execute'),
					'authAcceptTerms', has_function_privilege('authenticated', 'public.accept_terms(text)', 'execute'),
					'anonAcceptTerms', has_function_privilege('anon', 'public.accept_terms(text)', 'execute'),
					'anonRemovalSelect', has_table_privilege('anon', 'public.removal_requests', 'select'),
					'authRemovalInsert', has_table_privilege('authenticated', 'public.removal_requests', 'insert'),
					'authRemovalSelect', has_table_privilege('authenticated', 'public.removal_requests', 'select'),
					'authRemovalUpdate', has_table_privilege('authenticated', 'public.removal_requests', 'update'),
					'authSanctionInsert', has_table_privilege('authenticated', 'public.user_sanctions', 'insert'),
					'authSanctionSelect', has_table_privilege('authenticated', 'public.user_sanctions', 'select'),
					'authTermsInsert', has_table_privilege('authenticated', 'public.terms_acceptances', 'insert'),
					'authTermsSelect', has_table_privilege('authenticated', 'public.terms_acceptances', 'select'),
					'authModeratorSelect', has_table_privilege('authenticated', 'public.moderator_users', 'select'),
					'authModeratorInsert', has_table_privilege('authenticated', 'public.moderator_users', 'insert')
				)::text
			`)
		) as Record<string, boolean>;
		expect(grants).toEqual({
			anonRemovalRequest: true,
			authRemovalRequest: true,
			anonModerateWarn: false,
			authModerateWarn: true,
			anonIsModerator: false,
			authIsModerator: true,
			authAcceptTerms: true,
			anonAcceptTerms: false,
			anonRemovalSelect: false,
			authRemovalInsert: false,
			authRemovalSelect: true,
			authRemovalUpdate: true,
			authSanctionInsert: false,
			authSanctionSelect: true,
			authTermsInsert: false,
			authTermsSelect: true,
			authModeratorSelect: true,
			authModeratorInsert: true
		});
	});

	it('distingue administrateurs, modérateurs et comptes ordinaires, et protège moderator_users', () => {
		const roles = JSON.parse(
			lastLine(`
				${moderationSetup}
				${asRole('authenticated', USER_A)}
				select json_build_object(
					'admin', public.is_moderator('${ADMIN}'),
					'moderator', public.is_moderator('${MODERATOR}'),
					'user', public.is_moderator('${USER_A}')
				)::text;
			`)
		);
		expect(roles).toEqual({ admin: true, moderator: true, user: false });
		expectOk(`
			${moderationSetup}
			${asRole('authenticated', MODERATOR)}
			do $$ begin
				if (select count(*) from public.moderator_users) <> 1 then raise exception 'LECTURE_MODERATEUR'; end if;
				begin
					insert into public.moderator_users(id) values ('${USER_A}');
					raise exception 'AUTO_PROMOTION';
				exception when insufficient_privilege then null;
				end;
			end $$;
		`);
		expectOk(`
			${moderationSetup}
			${asRole('authenticated', ADMIN)}
			insert into public.moderator_users(id) values ('${USER_A}');
			reset role;
			do $$ begin
				if not public.is_moderator('${USER_A}') then raise exception 'PROMOTION_ADMIN'; end if;
			end $$;
		`);
	});

	it('gère avertissements, suspensions, bannissements et levées avec historique', () => {
		expectOk(`
			${moderationSetup}
			${asRole('authenticated', MODERATOR)}
			do $$ begin
				perform public.moderate_warn_user('${USER_A}', 'Avertissement de test');
				perform public.moderate_suspend_user('${USER_A}', 'Suspension de test', 7);
				begin
					perform public.moderate_ban_user('${USER_A}', 'Interdit aux modérateurs');
					raise exception 'BAN_AUTORISE';
				exception when others then
					if sqlerrm <> 'FORBIDDEN' then raise; end if;
				end;
				begin
					perform public.moderate_warn_user('${MODERATOR}', 'Auto sanction');
					raise exception 'AUTO_SANCTION';
				exception when others then
					if sqlerrm <> 'SELF_MODERATION' then raise; end if;
				end;
				begin
					perform public.moderate_suspend_user('${USER_A}', 'Durée invalide', 0);
					raise exception 'DUREE_AUTORISEE';
				exception when others then
					if sqlerrm <> 'INVALID_DURATION' then raise; end if;
				end;
				if (select count(*) from public.user_sanctions where user_id = '${USER_A}') <> 2 then raise exception 'HISTORIQUE_INCOMPLET'; end if;
			end $$;
			${asRole('authenticated', USER_A)}
			do $$ begin
				if public.can_contribute() then raise exception 'SUSPENSION_INACTIVE'; end if;
			end $$;
			${asRole('authenticated', ADMIN)}
			do $$ begin
				perform public.moderate_ban_user('${USER_A}', 'Bannissement définitif');
				if not exists (select 1 from public.banned_users where user_id = '${USER_A}' and expires_at is null) then raise exception 'BAN_NON_DEFINITIF'; end if;
				perform public.moderate_lift_user('${USER_A}', 'Recours accepté');
				if not exists (
					select 1 from public.user_sanctions
					where user_id = '${USER_A}' and kind = 'suspension' and lifted_at is not null and lift_reason = 'Recours accepté'
				) then raise exception 'LEVEE_NON_TRACEE'; end if;
				begin
					perform public.moderate_lift_user('${USER_A}', 'Déjà levée');
					raise exception 'LEVEE_INVALIDE';
				exception when others then
					if sqlerrm <> 'NOT_SUSPENDED' then raise; end if;
				end;
			end $$;
			${asRole('authenticated', USER_A)}
			do $$ begin
				if not public.can_contribute() then raise exception 'BAN_NON_LEVE'; end if;
			end $$;
		`);
		expectOk(`
			${moderationSetup}
			insert into public.banned_users(user_id, reason, banned_by, expires_at)
			values ('${USER_B}', 'Ancienne sanction', '${ADMIN}', now() - interval '1 hour');
			insert into public.banned_users(user_id, reason, banned_by, expires_at)
			values ('${MODERATOR}', 'Ancienne sanction', '${ADMIN}', now() - interval '1 hour');
			insert into public.user_sanctions(user_id, kind, reason, issued_by, expires_at)
			values ('${USER_A}', 'suspension', 'Test historique', '${ADMIN}', now() + interval '7 days');
			insert into public.user_sanctions(user_id, kind, reason, issued_by)
			values ('${USER_B}', 'warning', 'Autre historique', '${ADMIN}');
			${asRole('authenticated', USER_B)}
			do $$ begin
				if not public.can_contribute() or public.is_moderator('${MODERATOR}') is not true then raise exception 'EXPIRATION_INACTIVE'; end if;
			end $$;
			${asRole('authenticated', USER_A)}
			do $$ begin
				if (select count(*) from public.user_sanctions) <> 1 or exists (select 1 from public.user_sanctions where user_id = '${USER_B}') then raise exception 'RLS_SANCTIONS'; end if;
				begin
					insert into public.user_sanctions(user_id, kind, reason) values ('${USER_A}', 'warning', 'Auto');
					raise exception 'INSERT_AUTORISE';
				exception when insufficient_privilege then null;
				end;
			end $$;
		`);
	});

	it('étend les signalements aux autres cibles et bloque doublons et cibles invalides', () => {
		expectOk(`
			${moderationSetup}
			${fightFixture('combat-cible', true, USER_B)}
			insert into public.fight_screenshots(id, fight_id, storage_path, kind, caption)
			values ('44444444-4444-4444-8444-444444444441', 'combat-cible', '${USER_B}/combat-cible/capture.png', 'autre', 'Capture');
			${asRole('authenticated', USER_B)}
			insert into public.fight_timestamps(id, fight_id, author_id, title, label, seconds, status)
			values ('44444444-4444-4444-8444-444444444442', 'combat-cible', '${USER_B}', 'Tours', 'Tour 1', 10, 'approved');
			insert into public.guide_entries(id, target_type, target_id, kind, title, body, author_id)
			values ('44444444-4444-4444-8444-444444444443', 'dungeon', 'donjon-test', 'tip', 'Conseil test', 'Contenu suffisamment long pour valider', '${USER_B}');
			${asRole('authenticated', USER_A)}
			insert into public.fight_reports(reporter_id, reason, reasons, target_type, target_id, message) values
				(auth.uid(), 'spam', array['spam'], 'record', 'combat-cible', 'Record suspect'),
				(auth.uid(), 'insulte', array['usurpation'], 'profile', '${USER_B}', 'Faux profil'),
				(auth.uid(), 'erreur', array['erreur_donnees'], 'screenshot', '44444444-4444-4444-8444-444444444441', 'Capture modifiée'),
				(auth.uid(), 'autre', array['autre'], 'timestamp', '44444444-4444-4444-8444-444444444442', 'Timecode incorrect'),
				(auth.uid(), 'erreur', array['contenu_obsolete'], 'guide_entry', '44444444-4444-4444-8444-444444444443', 'Lien mort');
			do $$ begin
				if (select count(*) from public.fight_reports) <> 5 then raise exception 'SIGNALEMENTS_MULTI'; end if;
				if not exists (
					select 1 from public.fight_reports
					where target_type = 'record' and fight_id = 'combat-cible' and target_label = 'Record ou performance'
				) then raise exception 'RECORD_JOIN'; end if;
				if exists (select 1 from public.fight_reports where target_type in ('profile', 'guide_entry') and fight_id is not null) then raise exception 'JOIN_INATTENDU'; end if;
				if not exists (select 1 from public.fight_reports where target_type = 'profile' and target_label = 'Profil') then raise exception 'LIBELLE_PROFIL'; end if;
				begin
					insert into public.fight_reports(reporter_id, reason, reasons, target_type, target_id)
					values (auth.uid(), 'spam', array['spam'], 'record', 'combat-cible');
					raise exception 'DOUBLON_AUTORISE';
				exception when unique_violation then null;
				end;
				begin
					insert into public.fight_reports(reporter_id, reason, reasons, target_type, target_id)
					values (auth.uid(), 'spam', array['spam'], 'profil', 'combat-cible');
					raise exception 'TYPE_INVALIDE';
				exception when others then
					if sqlerrm <> 'INVALID_TARGET' then raise; end if;
				end;
				begin
					insert into public.fight_reports(reporter_id, reason, reasons, target_type, target_id)
					values (auth.uid(), 'spam', array['motif_inconnu'], 'profile', '${USER_A}');
					raise exception 'MOTIF_INVALIDE';
				exception when check_violation then null;
				end;
				begin
					insert into public.fight_reports(reporter_id, reason, reasons, target_type, target_id)
					values ('${USER_B}', 'spam', array['spam'], 'profile', '${USER_A}');
					raise exception 'USURPATION_AUTORISEE';
				exception when others then
					if sqlerrm <> 'FORBIDDEN' then raise; end if;
				end;
			end $$;
			${asRole('authenticated', MODERATOR)}
			do $$ begin
				if (select count(*) from public.fight_reports) <> 5 then raise exception 'LECTURE_MODERATEUR'; end if;
			end $$;
		`);
	});

	it('enregistre les demandes de retrait sans compte, les CGU versionnées et anonymise le journal', () => {
		expectOk(`
			${moderationSetup}
			${asRole('anon')}
			do $$ declare v_id uuid; begin
				v_id := public.submit_removal_request('Alice Martin', 'alice@example.test', 'profile', 'https://dofight.test/auteurs/x', 'Profil', 'Demande de retrait pour un profil qui me concerne.');
				if v_id is null then raise exception 'DEMANDE_VIDE'; end if;
				begin
					perform public.submit_removal_request('Alice', 'pas-un-email', 'profile', 'https://x.test', 'Profil', 'Message suffisamment long pour passer.');
					raise exception 'EMAIL_INVALIDE';
				exception when others then
					if sqlerrm <> 'INVALID_EMAIL' then raise; end if;
				end;
				begin
					perform public.submit_removal_request('Alice', 'alice2@example.test', 'profile', 'javascript:alert(1)', 'Profil', 'Message suffisamment long pour passer.');
					raise exception 'URL_INVALIDE';
				exception when others then
					if sqlerrm <> 'INVALID_URL' then raise; end if;
				end;
				begin
					perform public.submit_removal_request('Alice', 'alice2@example.test', 'profile', 'https://x.test', 'Profil', 'court');
					raise exception 'MESSAGE_INVALIDE';
				exception when others then
					if sqlerrm <> 'INVALID_MESSAGE' then raise; end if;
				end;
				begin
					perform public.submit_removal_request('Alice', 'alice2@example.test', 'inconnu', 'https://x.test', 'Profil', 'Message suffisamment long pour passer.');
					raise exception 'TYPE_INVALIDE';
				exception when others then
					if sqlerrm <> 'INVALID_TARGET' then raise; end if;
				end;
				begin
					perform 1 from public.removal_requests limit 1;
					raise exception 'LECTURE_ANON';
				exception when insufficient_privilege then null;
				end;
			end $$;
			reset role;
			do $$ begin
				if (select count(*) from public.removal_requests) <> 1 then raise exception 'DEMANDE_NON_ENREGISTREE'; end if;
				if (select requester_email from public.removal_requests limit 1) <> 'alice@example.test' then raise exception 'EMAIL_NON_NORMALISE'; end if;
			end $$;
			${asRole('authenticated', USER_A)}
			do $$ declare v_rows integer; begin
				update public.removal_requests set status = 'resolved';
				get diagnostics v_rows = row_count;
				if v_rows <> 0 then raise exception 'MODIF_NON_STAFF'; end if;
			end $$;
			${asRole('authenticated', MODERATOR)}
			do $$ declare v_rows integer; begin
				if (select count(*) from public.removal_requests) <> 1 then raise exception 'LECTURE_MODERATEUR'; end if;
				update public.removal_requests
				set status = 'resolved', handled_at = now(), handled_by = auth.uid(), handling_note = 'Contenu masqué'
				where requester_email = 'alice@example.test';
				get diagnostics v_rows = row_count;
				if v_rows <> 1 then raise exception 'TRAITEMENT_MODERATEUR'; end if;
				if public.accept_terms('2026-12-22') is not true then raise exception 'CGU_REFUSEE'; end if;
				begin
					perform public.accept_terms('2026/12/22');
					raise exception 'VERSION_INVALIDE';
				exception when others then
					if sqlerrm <> 'INVALID_VERSION' then raise; end if;
				end;
				if not exists (select 1 from public.terms_acceptances where user_id = auth.uid() and version = '2026-12-22') then raise exception 'CGU_NON_ENREGISTREE'; end if;
			end $$;
			${asRole('authenticated', USER_B)}
			do $$ begin
				if (select count(*) from public.terms_acceptances) <> 0 then raise exception 'CGU_FUITES'; end if;
			end $$;
			reset role;
			do $$ begin
				if not exists (
					select 1 from public.admin_audit_log
					where table_name = 'removal_requests' and action = 'UPDATE' and admin_id = '${MODERATOR}'
					and details::text not like '%alice@example.test%'
					and details::text not like '%Demande de retrait%'
				) then raise exception 'AUDIT_SENSIBLE'; end if;
			end $$;
		`);
	});

	it('limite les demandes de retrait à cinq par adresse et vingt-quatre heures', () => {
		expectOk(`
			${asRole('anon')}
			do $$ declare i integer; begin
				for i in 1..5 loop
					perform public.submit_removal_request('Alice', 'limite@example.test', 'other', 'https://dofight.test/x', 'Contenu', 'Message suffisamment long pour être accepté.');
				end loop;
				begin
					perform public.submit_removal_request('Alice', 'limite@example.test', 'other', 'https://dofight.test/x', 'Contenu', 'Message suffisamment long pour être accepté.');
					raise exception 'LIMITE_NON_APPLIQUEE';
				exception when others then
					if sqlerrm <> 'RATE_DAILY' then raise; end if;
				end;
			end $$;
		`);
	});

	it('purge les sanctions expirées, demandes traitées et journaux de plus de douze mois', () => {
		expectOk(`
			${moderationSetup}
			insert into public.banned_users(user_id, reason, banned_by, expires_at) values
				('${USER_A}', 'Expirée', '${ADMIN}', now() - interval '1 hour'),
				('${USER_B}', 'Permanente', '${ADMIN}', null);
			insert into public.user_sanctions(user_id, kind, reason, issued_by, issued_at, expires_at, lifted_at) values
				('${USER_A}', 'warning', 'Ancien avertissement', '${ADMIN}', now() - interval '13 months', null, null),
				('${USER_A}', 'warning', 'Avertissement récent', '${ADMIN}', now() - interval '1 month', null, null),
				('${USER_A}', 'suspension', 'Suspension ancienne', '${ADMIN}', now() - interval '14 months', now() - interval '13 months', null),
				('${USER_A}', 'suspension', 'Suspension active', '${ADMIN}', now() - interval '1 day', now() + interval '5 days', null);
			insert into public.removal_requests(requester_name, requester_email, target_type, target_label, message, status, created_at, handled_at) values
				('Ancien', 'ancien@example.test', 'other', '', 'Message suffisamment long pour être valide.', 'open', now() - interval '13 months', null),
				('Traité', 'traite@example.test', 'other', '', 'Message suffisamment long pour être valide.', 'resolved', now() - interval '8 months', now() - interval '7 months'),
				('Récent', 'recent@example.test', 'other', '', 'Message suffisamment long pour être valide.', 'open', now() - interval '2 months', null);
			insert into public.admin_audit_log(admin_id, action, table_name, row_id, details, created_at) values
				('${ADMIN}', 'UPDATE', 'fights', 'ancien', '{}'::jsonb, now() - interval '13 months'),
				('${ADMIN}', 'UPDATE', 'fights', 'recent', '{}'::jsonb, now() - interval '1 month');
			select public.delete_expired_admin_audit_log();
			do $$ begin
				if exists (select 1 from public.banned_users where user_id = '${USER_A}') or not exists (select 1 from public.banned_users where user_id = '${USER_B}') then raise exception 'PURGE_BANNIS'; end if;
				if exists (select 1 from public.user_sanctions where reason = 'Ancien avertissement') or exists (select 1 from public.user_sanctions where reason = 'Suspension ancienne') then raise exception 'PURGE_SANCTIONS'; end if;
				if (select count(*) from public.user_sanctions) <> 2 then raise exception 'SANCTIONS_RECENTES'; end if;
				if (select count(*) from public.removal_requests) <> 1 or not exists (select 1 from public.removal_requests where requester_email = 'recent@example.test') then raise exception 'PURGE_DEMANDES'; end if;
				if exists (select 1 from public.admin_audit_log where row_id = 'ancien') or not exists (select 1 from public.admin_audit_log where row_id = 'recent') then raise exception 'PURGE_JOURNAL'; end if;
			end $$;
		`);
	});

	it('corrige les écarts d’audit : journal expurgé, levée de sanction encadrée, rôles et modération de profil', () => {
		expectOk(`
			${moderationSetup}
			update public.profiles set bio = 'Bio à effacer', links = '[{"label":"Site","url":"https://exemple.test"}]'::jsonb where id = '${USER_A}';
			${asRole('anon')}
			select public.submit_removal_request('Alice Martin', 'alice@example.test', 'other', 'https://dofight.test/x', 'Contenu', 'Message privé suffisamment long pour être accepté.');
			${asRole('authenticated', MODERATOR)}
			do $$ begin
				update public.removal_requests set status = 'resolved', handled_at = now(), handled_by = auth.uid(), handling_note = 'Note interne confidentielle' where requester_email = 'alice@example.test';
				if current_setting('request.jwt.claim.sub', true) is null then raise exception 'SESSION'; end if;
				if public.current_staff_role() <> 'moderator' then raise exception 'ROLE_MODERATEUR'; end if;
				if (select moderator from public.admin_list_users() where id = '${MODERATOR}') is distinct from true then raise exception 'COLONNE_MODERATEUR'; end if;
				if (select moderator from public.admin_list_users() where id = '${USER_A}') is distinct from false then raise exception 'COLONNE_MEMBRE'; end if;
				perform public.moderate_profile('${USER_A}', 'Profil contraire aux règles');
				if exists (select 1 from public.profiles where id = '${USER_A}' and (bio <> '' or links <> '[]'::jsonb or avatar_url is not null or display_name <> 'Compte modéré ' || left('${USER_A}', 8))) then raise exception 'PROFIL_NON_NETTOYE'; end if;
				begin
					perform public.moderate_profile('${MODERATOR}', 'Auto-modération');
					raise exception 'AUTO_MODERATION';
				exception when others then
					if sqlerrm <> 'SELF_MODERATION' then raise; end if;
				end;
				begin
					perform public.moderate_profile('${USER_A}', 'ab');
					raise exception 'MOTIF_INVALIDE';
				exception when others then
					if sqlerrm <> 'INVALID_REASON' then raise; end if;
				end;
			end $$;
			reset role;
			do $$ begin
				if exists (
					select 1 from public.admin_audit_log
					where table_name = 'removal_requests'
					and (details::text like '%Alice Martin%' or details::text like '%alice@example.test%' or details::text like '%Message privé%' or details::text like '%Note interne%')
				) then raise exception 'AUDIT_NON_EXPURGE'; end if;
				if not exists (select 1 from public.admin_audit_log where action = 'MODERATE_PROFILE' and row_id = '${USER_A}' and admin_id = '${MODERATOR}') then raise exception 'AUDIT_PROFIL'; end if;
			end $$;
			${asRole('authenticated', ADMIN)}
			do $$ begin
				if public.current_staff_role() <> 'admin' then raise exception 'ROLE_ADMIN'; end if;
				perform public.moderate_suspend_user('${USER_A}', 'Suspension admin', 7);
			end $$;
			${asRole('authenticated', MODERATOR)}
			do $$ begin
				begin
					perform public.moderate_lift_user('${USER_A}', 'Tentative modérateur');
					raise exception 'LEVEE_ADMIN_AUTORISEE';
				exception when others then
					if sqlerrm <> 'FORBIDDEN' then raise; end if;
				end;
			end $$;
			${asRole('authenticated', ADMIN)}
			do $$ begin
				perform public.moderate_lift_user('${USER_A}', 'Levée admin');
			end $$;
			${asRole('authenticated', MODERATOR)}
			do $$ begin
				perform public.moderate_suspend_user('${USER_B}', 'Suspension modérateur', 7);
				perform public.moderate_lift_user('${USER_B}', 'Levée modérateur');
			end $$;
			reset role;
			do $$ begin
				if exists (select 1 from public.banned_users where user_id = '${USER_B}') then raise exception 'LEVEE_MODERATEUR'; end if;
			end $$;
		`);
	});
});
