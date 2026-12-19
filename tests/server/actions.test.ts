import { describe, expect, it, vi } from 'vitest';
import { isHttpError, isRedirect } from '@sveltejs/kit';
import { actions as loginActions } from '../../src/routes/connexion/+page.server.js';
import { actions as publishActions } from '../../src/routes/publier/+page.server.js';
import { actions as editActions } from '../../src/routes/compte/combats/[id]/+page.server.js';

type FormValues = Record<string, string | string[]>;

function formRequest(values: FormValues) {
	const form = new FormData();
	for (const [key, value] of Object.entries(values)) {
		for (const item of Array.isArray(value) ? value : [value]) form.append(key, item);
	}
	return { formData: async () => form } as unknown as Request;
}

async function capture(run: () => Promise<unknown> | unknown) {
	try {
		return { result: await run() };
	} catch (error) {
		if (isRedirect(error)) return { redirect: error.location, status: error.status };
		if (isHttpError(error)) {
			const body = error.body as { message?: string } | string | undefined;
			return { httpError: error.status, message: typeof body === 'string' ? body : body?.message };
		}
		throw error;
	}
}

function localsWith(supabase: unknown, user: { id: string; email?: string } | null = null) {
	return { supabase, getUser: async () => user } as never;
}

const credentials = { email: 'joueur@example.test', password: 'motdepasse123' };

const publicationFields: FormValues = {
	encounterId: 'dofindex-dungeon-8',
	description: 'Une stratégie claire et détaillée.',
	turns: '12',
	durationHours: '1',
	durationMinutes: '2',
	durationSeconds: '5',
	videoUrl: 'https://www.youtube.com/watch?v=abc12345',
	team: ['iop', 'cra'],
	level: ['200', '195'],
	stuff: ['Stuff Iop', ''],
	achievements: ['dofindex-achievement-488']
};

describe('connexion', () => {
	it('refuse des identifiants invalides', async () => {
		const { result } = await capture(() => loginActions.login({
			request: formRequest({ email: 'invalide', password: '123' }),
			locals: localsWith(null),
			url: new URL('http://localhost/connexion')
		} as never));
		expect(result).toMatchObject({ status: 400 });
	});

	it('indique que les comptes sont indisponibles sans Supabase', async () => {
		const { result } = await capture(() => loginActions.login({
			request: formRequest(credentials),
			locals: localsWith(null),
			url: new URL('http://localhost/connexion')
		} as never));
		expect(result).toMatchObject({ status: 503 });
	});

	it('connecte un compte valide puis redirige vers Mon compte', async () => {
		const signInWithPassword = vi.fn(async () => ({ error: null }));
		const { redirect, status } = await capture(() => loginActions.login({
			request: formRequest(credentials),
			locals: localsWith({ auth: { signInWithPassword } }),
			url: new URL('http://localhost/connexion')
		} as never));
		expect(signInWithPassword).toHaveBeenCalledWith(credentials);
		expect(status).toBe(303);
		expect(redirect).toBe('/compte');
	});

	it('revient sur la page demandée après connexion et refuse les redirections externes', async () => {
		const signInWithPassword = vi.fn(async () => ({ error: null }));
		const locals = localsWith({ auth: { signInWithPassword } });
		const valid = await capture(() => loginActions.login({
			request: formRequest({ ...credentials, next: '/combats?member=Cr%C3%A2' }),
			locals,
			url: new URL('http://localhost/connexion?next=%2Fcombats')
		} as never));
		expect(valid).toMatchObject({ status: 303, redirect: '/combats?member=Cr%C3%A2' });
		const external = await capture(() => loginActions.login({
			request: formRequest({ ...credentials, next: '//evil.test' }),
			locals,
			url: new URL('http://localhost/connexion')
		} as never));
		expect(external).toMatchObject({ status: 303, redirect: '/compte' });
	});

	it('signale un échec de connexion Supabase', async () => {
		const { result } = await capture(() => loginActions.login({
			request: formRequest(credentials),
			locals: localsWith({ auth: { signInWithPassword: vi.fn(async () => ({ error: { message: 'Invalid login credentials' } })) } }),
			url: new URL('http://localhost/connexion')
		} as never));
		expect(result).toMatchObject({ status: 400, data: { message: expect.stringContaining('Connexion impossible') } });
	});

	it('exige l’acceptation des CGU à l’inscription', async () => {
		const signUp = vi.fn();
		const { result } = await capture(() => loginActions.signup({
			request: formRequest(credentials),
			locals: localsWith({ auth: { signUp } }),
			url: new URL('https://dofight.test/connexion?/signup')
		} as never));
		expect(result).toMatchObject({ status: 400, data: { message: expect.stringContaining('conditions générales') } });
		expect(signUp).not.toHaveBeenCalled();
	});

	it('crée un compte et demande la confirmation par e-mail', async () => {
		const signUp = vi.fn(async () => ({ data: { session: null }, error: null }));
		const { result } = await capture(() => loginActions.signup({
			request: formRequest({ ...credentials, acceptTerms: 'on' }),
			locals: localsWith({ auth: { signUp } }),
			url: new URL('https://dofight.test/connexion?/signup')
		} as never));
		expect(signUp).toHaveBeenCalledWith({ ...credentials, options: { emailRedirectTo: 'https://dofight.test/auth/callback' } });
		expect(result).toMatchObject({ success: true, message: expect.stringContaining('boîte mail') });
	});
});

describe('publication d’un combat', () => {
	it('refuse un visiteur non connecté', async () => {
		const { result } = await capture(() => publishActions.default({
			request: formRequest(publicationFields),
			locals: localsWith(null, null)
		} as never));
		expect(result).toMatchObject({ status: 401 });
	});

	it('refuse un formulaire incomplet', async () => {
		const rpc = vi.fn();
		const { result } = await capture(() => publishActions.default({
			request: formRequest({ ...publicationFields, turns: '0', videoUrl: 'pas-une-url' }),
			locals: localsWith({ rpc }, { id: 'user-1' })
		} as never));
		expect(result).toMatchObject({ status: 400 });
		expect(rpc).not.toHaveBeenCalled();
	});

	it('publie via la RPC et redirige vers la fiche du combat', async () => {
		const rpc = vi.fn(async () => ({ data: 'nouveau-combat', error: null }));
		const { redirect, status } = await capture(() => publishActions.default({
			request: formRequest(publicationFields),
			locals: localsWith({ rpc }, { id: 'user-1' })
		} as never));
		expect(rpc).toHaveBeenCalledWith('create_fight', {
			p_encounter_id: 'dofindex-dungeon-8',
			p_turns: 12,
			p_duration_seconds: 3725,
			p_video_url: 'https://www.youtube.com/watch?v=abc12345',
			p_description: 'Une stratégie claire et détaillée.',
			p_participants: [
				{ class_id: 'iop', level: 200, stuff: 'Stuff Iop' },
				{ class_id: 'cra', level: 195, stuff: null }
			],
			p_achievement_ids: ['dofindex-achievement-488']
		});
		expect(status).toBe(303);
		expect(redirect).toBe('/combats/nouveau-combat');
	});

	it('traduit les erreurs métier de la RPC', async () => {
		const { result } = await capture(() => publishActions.default({
			request: formRequest(publicationFields),
			locals: localsWith({ rpc: vi.fn(async () => ({ data: null, error: { message: 'BANNED' } })) }, { id: 'user-1' })
		} as never));
		expect(result).toMatchObject({ status: 403, data: { message: expect.stringContaining('suspendu') } });
	});
});

const ownedFight = {
	id: 'fight-1',
	encounter_id: 'dofindex-dungeon-8',
	author_id: 'user-1',
	turns: 10,
	duration_seconds: 300,
	video_url: 'https://www.youtube.com/watch?v=abc12345',
	description: 'Ancienne description'
};

function editSupabase(options: {
	fight?: typeof ownedFight | null;
	admin?: boolean;
	updateError?: { message: string } | null;
} = {}) {
	const fight = 'fight' in options ? options.fight : ownedFight;
	const rpc = vi.fn(async () => ({ data: null, error: options.updateError ?? null }));
	const from = vi.fn((table: string) => {
		const result = table === 'fights'
			? { data: fight ?? null, error: null }
			: table === 'admin_users'
				? { data: options.admin ? { id: 'admin-1' } : null, error: null }
				: { data: null, error: null };
		const builder = {
			select: () => builder,
			eq: () => builder,
			maybeSingle: async () => result
		};
		return builder;
	});
	return { supabase: { from, rpc }, rpc };
}

describe('modification d’un combat', () => {
	it('redirige un visiteur non connecté vers la connexion', async () => {
		const { supabase } = editSupabase();
		const { redirect, status } = await capture(() => editActions.default({
			locals: localsWith(supabase, null),
			params: { id: 'fight-1' },
			request: formRequest(publicationFields)
		} as never));
		expect(status).toBe(303);
		expect(redirect).toBe('/connexion');
	});

	it('refuse la modification d’un combat d’un autre auteur', async () => {
		const { supabase, rpc } = editSupabase();
		const { httpError, message } = await capture(() => editActions.default({
			locals: localsWith(supabase, { id: 'autre-utilisateur' }),
			params: { id: 'fight-1' },
			request: formRequest(publicationFields)
		} as never));
		expect(httpError).toBe(404);
		expect(message).toBe('Publication introuvable');
		expect(rpc).not.toHaveBeenCalled();
	});

	it('refuse un formulaire invalide sans appeler la RPC', async () => {
		const { supabase, rpc } = editSupabase();
		const { result } = await capture(() => editActions.default({
			locals: localsWith(supabase, { id: 'user-1' }),
			params: { id: 'fight-1' },
			request: formRequest({ ...publicationFields, description: '' })
		} as never));
		expect(result).toMatchObject({ status: 400 });
		expect(rpc).not.toHaveBeenCalled();
	});

	it('enregistre les modifications de l’auteur via update_fight', async () => {
		const { supabase, rpc } = editSupabase();
		const { redirect, status } = await capture(() => editActions.default({
			locals: localsWith(supabase, { id: 'user-1' }),
			params: { id: 'fight-1' },
			request: formRequest({ ...publicationFields, turns: '15', description: 'Description modifiée' })
		} as never));
		expect(rpc).toHaveBeenCalledWith('update_fight', {
			p_fight_id: 'fight-1',
			p_encounter_id: 'dofindex-dungeon-8',
			p_turns: 15,
			p_duration_seconds: 3725,
			p_video_url: 'https://www.youtube.com/watch?v=abc12345',
			p_description: 'Description modifiée',
			p_participants: [
				{ class_id: 'iop', level: 200, stuff: 'Stuff Iop' },
				{ class_id: 'cra', level: 195, stuff: null }
			],
			p_achievement_ids: ['dofindex-achievement-488']
		});
		expect(status).toBe(303);
		expect(redirect).toBe('/compte');
	});

	it('renvoie un administrateur vers l’administration après modification', async () => {
		const { supabase } = editSupabase({ fight: { ...ownedFight, author_id: 'autre-auteur' }, admin: true });
		const { redirect, status } = await capture(() => editActions.default({
			locals: localsWith(supabase, { id: 'admin-1' }),
			params: { id: 'fight-1' },
			request: formRequest(publicationFields)
		} as never));
		expect(status).toBe(303);
		expect(redirect).toBe('/administration');
	});

	it('traduit une erreur de la RPC update_fight', async () => {
		const { supabase } = editSupabase({ updateError: { message: 'FORBIDDEN' } });
		const { result } = await capture(() => editActions.default({
			locals: localsWith(supabase, { id: 'user-1' }),
			params: { id: 'fight-1' },
			request: formRequest(publicationFields)
		} as never));
		expect(result).toMatchObject({ status: 403, data: { message: expect.stringContaining('pas le droit') } });
	});
});
