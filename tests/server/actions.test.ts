import { describe, expect, it, vi } from 'vitest';
import { isHttpError, isRedirect } from '@sveltejs/kit';
import { actions as loginActions } from '../../src/routes/connexion/+page.server.js';
import { actions as accountActions } from '../../src/routes/compte/+page.server.js';
import { GET as authCallback } from '../../src/routes/auth/callback/+server.js';
import { OAUTH_NEXT_COOKIE, OAUTH_TERMS_COOKIE } from '../../src/lib/auth.js';
import { TERMS_VERSION } from '../../src/lib/legal.js';
import { actions as publishActions } from '../../src/routes/publier/+page.server.js';
import { actions as editActions } from '../../src/routes/compte/combats/[id]/+page.server.js';
import { DEFAULT_SITE_SETTINGS } from '../../src/lib/server/siteSettings.js';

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

function localsWith(supabase: unknown, user: { id: string } | null = null, extra: Record<string, unknown> = {}) {
	return { supabase, getUser: async () => user, ...extra } as never;
}

function oauthCookies(initial: Record<string, string> = {}) {
	const store = new Map<string, string>(Object.entries(initial));
	const setMock = vi.fn((name: string, value: string) => {
		store.set(name, value);
	});
	const deleteMock = vi.fn((name: string) => {
		store.delete(name);
	});
	return {
		get: (name: string) => store.get(name) ?? null,
		set: setMock,
		delete: deleteMock,
		setMock,
		deleteMock
	};
}

const publicationFields: FormValues = {
	encounterId: 'dofindex-dungeon-8',
	description: 'Une stratégie claire et détaillée.',
	turns: '12',
	durationHours: '1',
	durationMinutes: '2',
	durationSeconds: '5',
	videoUrl: 'https://www.youtube.com/watch?v=abc12345',
	gameVersion: '3.8.4.9',
	team: ['iop', 'cra'],
	level: ['200', '195'],
	stuff: ['Stuff Iop', ''],
	achievements: ['dofindex-achievement-488']
};

describe('connexion OAuth', () => {
	it('exige l’acceptation des CGU avant de lancer le fournisseur', async () => {
		const signInWithOAuth = vi.fn();
		const { result } = await capture(() =>
			loginActions.discord({
				request: formRequest({ next: '/combats' }),
				locals: localsWith({ auth: { signInWithOAuth } }),
				url: new URL('https://dofight.test/connexion')
			} as never)
		);
		expect(result).toMatchObject({ status: 400, data: { message: expect.stringContaining('conditions générales') } });
		expect(signInWithOAuth).not.toHaveBeenCalled();
	});

	it('indique que les comptes sont indisponibles sans Supabase', async () => {
		const { result } = await capture(() =>
			loginActions.discord({
				request: formRequest({ acceptTerms: 'on' }),
				locals: localsWith(null),
				url: new URL('https://dofight.test/connexion')
			} as never)
		);
		expect(result).toMatchObject({ status: 503 });
	});

	it('lance OAuth Discord avec le cookie de retour et uniquement un chemin interne', async () => {
		const signInWithOAuth = vi.fn(async () => ({
			data: { url: 'https://mock.supabase.test/auth/v1/authorize?provider=discord' },
			error: null
		}));
		const locals = localsWith({ auth: { signInWithOAuth } });
		const cookies = oauthCookies();
		const valid = await capture(() =>
			loginActions.discord({
				request: formRequest({ acceptTerms: 'on', next: '/combats?member=Cr%C3%A2' }),
				locals,
				cookies,
				url: new URL('https://dofight.test/connexion')
			} as never)
		);
		expect(signInWithOAuth).toHaveBeenCalledWith({
			provider: 'discord',
			options: { redirectTo: 'https://dofight.test/auth/callback' }
		});
		expect(cookies.setMock).toHaveBeenCalledWith(
			OAUTH_NEXT_COOKIE,
			'/combats?member=Cr%C3%A2',
			expect.objectContaining({
				path: '/auth/callback',
				httpOnly: true,
				sameSite: 'lax',
				secure: true,
				maxAge: 600
			})
		);
		expect(valid).toMatchObject({
			status: 303,
			redirect: 'https://mock.supabase.test/auth/v1/authorize?provider=discord'
		});
		signInWithOAuth.mockClear();
		cookies.setMock.mockClear();
		await capture(() =>
			loginActions.discord({
				request: formRequest({ acceptTerms: 'on', next: '//evil.test' }),
				locals,
				cookies,
				url: new URL('https://dofight.test/connexion')
			} as never)
		);
		expect(signInWithOAuth).toHaveBeenCalledWith({
			provider: 'discord',
			options: { redirectTo: 'https://dofight.test/auth/callback' }
		});
		expect(cookies.setMock).toHaveBeenCalledWith(OAUTH_NEXT_COOKIE, '/compte', expect.objectContaining({ path: '/auth/callback' }));
		expect(cookies.setMock).toHaveBeenCalledWith(OAUTH_TERMS_COOKIE, TERMS_VERSION, expect.objectContaining({ path: '/auth/callback', httpOnly: true, maxAge: 600 }));
	});

	it('lance OAuth Google avec le même flux PKCE et les mêmes cookies', async () => {
		const signInWithOAuth = vi.fn(async () => ({
			data: { url: 'https://mock.supabase.test/auth/v1/authorize?provider=google' },
			error: null
		}));
		const locals = localsWith({ auth: { signInWithOAuth } });
		const cookies = oauthCookies();
		const result = await capture(() =>
			loginActions.google({
				request: formRequest({ acceptTerms: 'on', next: '/compte' }),
				locals,
				cookies,
				url: new URL('https://dofight.test/connexion')
			} as never)
		);
		expect(signInWithOAuth).toHaveBeenCalledWith({
			provider: 'google',
			options: { redirectTo: 'https://dofight.test/auth/callback' }
		});
		expect(cookies.setMock).toHaveBeenCalledWith(OAUTH_NEXT_COOKIE, '/compte', expect.objectContaining({ path: '/auth/callback' }));
		expect(cookies.setMock).toHaveBeenCalledWith(OAUTH_TERMS_COOKIE, TERMS_VERSION, expect.objectContaining({ path: '/auth/callback' }));
		expect(result).toMatchObject({ status: 303, redirect: 'https://mock.supabase.test/auth/v1/authorize?provider=google' });
	});

	it('signale un échec de démarrage OAuth Supabase et efface le cookie de retour', async () => {
		const cookies = oauthCookies();
		const { result } = await capture(() =>
			loginActions.discord({
				request: formRequest({ acceptTerms: 'on' }),
				locals: localsWith({
					auth: {
						signInWithOAuth: vi.fn(async () => ({ data: { url: null }, error: { message: 'Provider not enabled' } }))
					}
				}),
				cookies,
				url: new URL('https://dofight.test/connexion')
			} as never)
		);
		expect(result).toMatchObject({
			status: 503,
			data: { message: expect.stringContaining('Connexion Discord indisponible') }
		});
		expect(cookies.deleteMock).toHaveBeenCalledWith(OAUTH_NEXT_COOKIE, { path: '/auth/callback' });
		expect(cookies.deleteMock).toHaveBeenCalledWith(OAUTH_TERMS_COOKIE, { path: '/auth/callback' });
	});
});

describe('retour OAuth', () => {
	it('enregistre l’acceptation des CGU versionnées après l’échange de code puis efface le cookie', async () => {
		const rpc = vi.fn(async () => ({ data: true, error: null }));
		const cookies = oauthCookies({ [OAUTH_NEXT_COOKIE]: '/compte', [OAUTH_TERMS_COOKIE]: TERMS_VERSION });
		const exchangeCodeForSession = vi.fn(async () => ({ error: null }));
		const { redirect, status } = await capture(() =>
			authCallback({
				locals: localsWith({ auth: { exchangeCodeForSession }, rpc }),
				cookies,
				url: new URL('https://dofight.test/auth/callback?code=code-discord')
			} as never)
		);
		expect(exchangeCodeForSession).toHaveBeenCalledWith('code-discord');
		expect(rpc).toHaveBeenCalledWith('accept_terms', { p_version: TERMS_VERSION });
		expect(cookies.deleteMock).toHaveBeenCalledWith(OAUTH_TERMS_COOKIE, { path: '/auth/callback' });
		expect(status).toBe(303);
		expect(redirect).toBe('/compte');
	});

	it('crée automatiquement le profil public au premier retour OAuth', async () => {
		const inserted: { display_name: string; id: string }[] = [];
		const from = vi.fn(() => ({
			select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }),
			insert: async (row: { display_name: string; id: string }) => {
				inserted.push(row);
				return { error: null };
			}
		}));
		const user = { id: 'user-google', app_metadata: { provider: 'google', providers: ['google'] }, user_metadata: { full_name: 'Yatomi' } };
		const { redirect, status } = await capture(() =>
			authCallback({
				locals: localsWith({ auth: { exchangeCodeForSession: vi.fn(async () => ({ data: { user }, error: null })), rpc: vi.fn() }, from }, null, { siteSettings: DEFAULT_SITE_SETTINGS }),
				cookies: oauthCookies({ [OAUTH_TERMS_COOKIE]: TERMS_VERSION }),
				url: new URL('https://dofight.test/auth/callback?code=code-google')
			} as never)
		);
		expect(inserted).toEqual([{ id: 'user-google', display_name: 'Yatomi' }]);
		expect(status).toBe(303);
		expect(redirect).toBe('/compte');
	});

	it('ajoute un suffixe quand le pseudo suggéré est déjà pris', async () => {
		const inserted: string[] = [];
		let call = 0;
		const from = vi.fn(() => ({
			select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }),
			insert: async (row: { display_name: string }) => {
				call += 1;
				if (call === 1) return { error: { code: '23505' } };
				inserted.push(row.display_name);
				return { error: null };
			}
		}));
		const user = { id: 'user-google', app_metadata: { provider: 'google' }, user_metadata: { full_name: 'Yatomi' } };
		await capture(() =>
			authCallback({
				locals: localsWith({ auth: { exchangeCodeForSession: vi.fn(async () => ({ data: { user }, error: null })), rpc: vi.fn() }, from }, null, { siteSettings: DEFAULT_SITE_SETTINGS }),
				cookies: oauthCookies(),
				url: new URL('https://dofight.test/auth/callback?code=code-google')
			} as never)
		);
		expect(inserted).toEqual(['Yatomi-2']);
	});

	it('tolère l’échec d’enregistrement des CGU ou l’absence de cookie sans bloquer la connexion', async () => {
		const rpc = vi.fn(async () => Promise.reject(new Error('network')));
		const cookies = oauthCookies({ [OAUTH_TERMS_COOKIE]: TERMS_VERSION });
		const rejected = await capture(() =>
			authCallback({
				locals: localsWith({ auth: { exchangeCodeForSession: vi.fn(async () => ({ error: null })) }, rpc }),
				cookies,
				url: new URL('https://dofight.test/auth/callback?code=code-discord')
			} as never)
		);
		expect(rejected).toMatchObject({ status: 303, redirect: '/compte' });
		const noCall = vi.fn();
		const withoutCookie = await capture(() =>
			authCallback({
				locals: localsWith({ auth: { exchangeCodeForSession: vi.fn(async () => ({ error: null })) }, rpc: noCall }),
				cookies: oauthCookies(),
				url: new URL('https://dofight.test/auth/callback?code=code-discord')
			} as never)
		);
		expect(withoutCookie).toMatchObject({ status: 303, redirect: '/compte' });
		expect(noCall).not.toHaveBeenCalled();
	});

	it('échange le code, lit le cookie de retour et revient sur la page demandée', async () => {
		const exchangeCodeForSession = vi.fn(async () => ({ error: null }));
		const verifyOtp = vi.fn();
		const cookies = oauthCookies({ [OAUTH_NEXT_COOKIE]: '/combats?member=Cr%C3%A2' });
		const { redirect, status } = await capture(() =>
			authCallback({
				locals: localsWith({ auth: { exchangeCodeForSession, verifyOtp } }),
				cookies,
				url: new URL('https://dofight.test/auth/callback?code=code-discord')
			} as never)
		);
		expect(exchangeCodeForSession).toHaveBeenCalledWith('code-discord');
		expect(verifyOtp).not.toHaveBeenCalled();
		expect(cookies.deleteMock).toHaveBeenCalledWith(OAUTH_NEXT_COOKIE, { path: '/auth/callback' });
		expect(status).toBe(303);
		expect(redirect).toBe('/combats?member=Cr%C3%A2');
	});

	it('accepte un compte existant quand les inscriptions sont suspendues, même si locals.getUser est encore vide', async () => {
		const discordUser = { id: 'user-1', app_metadata: { provider: 'discord' } };
		const exchangeCodeForSession = vi.fn(async () => ({ error: null }));
		const getUser = vi.fn(async () => ({ data: { user: discordUser }, error: null }));
		const signOut = vi.fn(async () => ({ error: null }));
		const maybeSingle = vi.fn(async () => ({ data: { id: 'user-1' }, error: null }));
		const from = vi.fn(() => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }));
		const { redirect, status } = await capture(() =>
			authCallback({
				locals: localsWith({ auth: { exchangeCodeForSession, getUser, signOut }, from }, null, { siteSettings: { ...DEFAULT_SITE_SETTINGS, suspendSignups: true } }),
				cookies: oauthCookies(),
				url: new URL('https://dofight.test/auth/callback?code=code-discord')
			} as never)
		);
		expect(signOut).not.toHaveBeenCalled();
		expect(maybeSingle).toHaveBeenCalled();
		expect(status).toBe(303);
		expect(redirect).toBe('/compte');
	});

	it('déconnecte un compte sans profil quand les inscriptions sont suspendues', async () => {
		const discordUser = { id: 'user-2', app_metadata: { provider: 'discord' } };
		const exchangeCodeForSession = vi.fn(async () => ({ error: null }));
		const getUser = vi.fn(async () => ({ data: { user: discordUser }, error: null }));
		const signOut = vi.fn(async () => ({ error: null }));
		const from = vi.fn(() => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }));
		const { redirect, status } = await capture(() =>
			authCallback({
				locals: localsWith({ auth: { exchangeCodeForSession, getUser, signOut }, from }, null, { siteSettings: { ...DEFAULT_SITE_SETTINGS, suspendSignups: true } }),
				cookies: oauthCookies(),
				url: new URL('https://dofight.test/auth/callback?code=code-discord')
			} as never)
		);
		expect(signOut).toHaveBeenCalledWith({ scope: 'local' });
		expect(status).toBe(303);
		expect(redirect).toBe('/connexion?inscriptions=1');
	});

	it('refuse une redirection externe et renvoie vers la connexion si l’échange échoue', async () => {
		const valid = await capture(() =>
			authCallback({
				locals: localsWith({ auth: { exchangeCodeForSession: vi.fn(async () => ({ error: null })) } }),
				cookies: oauthCookies({ [OAUTH_NEXT_COOKIE]: '//evil.test' }),
				url: new URL('https://dofight.test/auth/callback?code=code-discord')
			} as never)
		);
		expect(valid).toMatchObject({ status: 303, redirect: '/compte' });
		const verifyOtp = vi.fn();
		const failure = await capture(() =>
			authCallback({
				locals: localsWith({
					auth: {
						exchangeCodeForSession: vi.fn(async () => ({ error: { message: 'invalid_grant' } })),
						verifyOtp
					}
				}),
				cookies: oauthCookies({ [OAUTH_NEXT_COOKIE]: '/combats' }),
				url: new URL('https://dofight.test/auth/callback?code=code-discord')
			} as never)
		);
		expect(failure).toMatchObject({ status: 303, redirect: '/connexion?erreur=oauth' });
		const otp = await capture(() =>
			authCallback({
				locals: localsWith({ auth: { exchangeCodeForSession: vi.fn(), verifyOtp } }),
				cookies: oauthCookies(),
				url: new URL('https://dofight.test/auth/callback?token_hash=abc&type=magiclink')
			} as never)
		);
		expect(otp).toMatchObject({ status: 303, redirect: '/connexion?erreur=oauth' });
		expect(verifyOtp).not.toHaveBeenCalled();
	});
});

describe('suppression du compte Discord', () => {
	it('refuse un visiteur non connecté', async () => {
		const { redirect, status } = await capture(() =>
			accountActions.deleteAccount({
				request: formRequest({ owner: 'user-1', confirmation: 'SUPPRIMER' }),
				locals: localsWith(null, null)
			} as never)
		);
		expect(status).toBe(303);
		expect(redirect).toBe('/connexion');
	});

	it('exige seulement la confirmation SUPPRIMER et déconnecte le compte', async () => {
		const rpc = vi.fn(async () => ({ data: [], error: null }));
		const signOut = vi.fn(async () => ({ error: null }));
		const from = vi.fn(() => ({ select: () => ({ eq: async () => ({ data: [], error: null }) }) }));
		const locals = localsWith({ from, rpc, auth: { signOut } }, { id: 'user-1' });
		const refused = await capture(() =>
			accountActions.deleteAccount({
				request: formRequest({ confirmation: 'oui' }),
				locals
			} as never)
		);
		expect(refused.result).toMatchObject({ status: 400, data: { message: expect.stringContaining('SUPPRIMER') } });
		expect(rpc).not.toHaveBeenCalled();
		const changed = await capture(() => accountActions.deleteAccount({ request: formRequest({ owner: 'autre', confirmation: 'SUPPRIMER' }), locals } as never));
		expect(changed.result).toMatchObject({ status: 409 });
		expect(rpc).not.toHaveBeenCalled();
		const deleted = await capture(() =>
			accountActions.deleteAccount({
				request: formRequest({ owner: 'user-1', confirmation: 'SUPPRIMER' }),
				locals
			} as never)
		);
		expect(rpc).toHaveBeenCalledWith('delete_own_account');
		expect(signOut).toHaveBeenCalledWith({ scope: 'global' });
		expect(deleted).toMatchObject({ status: 303, redirect: '/' });
	});
});

describe('suppression d’une publication', () => {
	it('affiche le message de suspension quand la base refuse la suppression', async () => {
		const builder = {
			select: () => builder,
			eq: () => builder,
			maybeSingle: async () => ({ data: null, error: null })
		};
		const del = { eq: () => ({ eq: () => ({ select: async () => ({ error: { message: 'PUBLICATIONS_SUSPENDED' } }) }) }) };
		const from = vi.fn(() => ({ ...builder, delete: () => del }));
		const { result } = await capture(() =>
			accountActions.deletePublication({
				request: formRequest({ id: '55555555-5555-4555-8555-555555555551' }),
				locals: localsWith({ from }, { id: 'user-1' })
			} as never)
		);
		expect(result).toMatchObject({ status: 503, data: { message: expect.stringContaining('publications') } });
	});
});

describe('contributions aux guides depuis le compte', () => {
	it('refuse un visiteur non connecté', async () => {
		const { redirect, status } = await capture(() =>
			accountActions.deleteGuideContribution({
				request: formRequest({ id: '55555555-5555-4555-8555-555555555551' }),
				locals: localsWith(null, null)
			} as never)
		);
		expect(status).toBe(303);
		expect(redirect).toBe('/connexion');
	});

	it('supprime uniquement une contribution de son auteur et signale une absence en 404', async () => {
		const select = vi.fn(async () => ({ data: [{ id: '55555555-5555-4555-8555-555555555551' }], error: null }));
		const eqAuthor = vi.fn(() => ({ select }));
		const eqId = vi.fn(() => ({ eq: eqAuthor }));
		const del = vi.fn(() => ({ eq: eqId }));
		const from = vi.fn(() => ({ delete: del }));
		const result = await accountActions.deleteGuideContribution({
			request: formRequest({ id: '55555555-5555-4555-8555-555555555551' }),
			locals: localsWith({ from }, { id: 'user-1' })
		} as never);
		expect(result).toEqual({ message: 'Contribution supprimée.' });
		expect(from).toHaveBeenCalledWith('guide_entries');
		expect(eqId).toHaveBeenCalledWith('id', '55555555-5555-4555-8555-555555555551');
		expect(eqAuthor).toHaveBeenCalledWith('author_id', 'user-1');

		const missing = await accountActions.deleteGuideContribution({
			request: formRequest({ id: '55555555-5555-4555-8555-555555555551' }),
			locals: localsWith({ from: vi.fn(() => ({ delete: () => ({ eq: () => ({ eq: () => ({ select: async () => ({ data: [], error: null }) }) }) }) })) }, { id: 'user-1' })
		} as never);
		expect(missing).toMatchObject({ status: 404 });
		const invalid = await accountActions.deleteGuideContribution({
			request: formRequest({ id: 'invalide' }),
			locals: localsWith({ from }, { id: 'user-1' })
		} as never);
		expect(invalid).toMatchObject({ status: 400 });
	});
});

describe('profil public', () => {
	it('refuse un pseudo déjà pris avec un message explicite sans modifier le profil', async () => {
		const select = vi.fn(async () => ({
			data: null,
			error: { code: '23505', message: 'duplicate key value violates unique constraint' }
		}));
		const eq = vi.fn(() => ({ select }));
		const update = vi.fn(() => ({ eq }));
		const insert = vi.fn();
		const locals = localsWith({ from: vi.fn(() => ({ update, insert })) }, { id: 'user-1' });
		const { result } = await capture(() =>
			accountActions.profile({
				request: formRequest({
					displayName: '  Yatomi  ',
					bio: 'Ma bio',
					linkLabel: ['Chaîne'],
					linkUrl: ['https://exemple.test/chaine']
				}),
				locals
			} as never)
		);
		expect(update).toHaveBeenCalledWith({
			display_name: 'Yatomi',
			bio: 'Ma bio',
			links: [{ label: 'Chaîne', url: 'https://exemple.test/chaine' }]
		});
		expect(eq).toHaveBeenCalledWith('id', 'user-1');
		expect(insert).not.toHaveBeenCalled();
		expect(result).toMatchObject({
			status: 409,
			data: { message: 'Ce pseudo est déjà pris. Choisis-en un autre.', error: true }
		});
	});

	it('enregistre un profil existant avec une mise à jour sans réécrire id', async () => {
		const select = vi.fn(async () => ({ data: [{ id: 'user-1' }], error: null }));
		const eq = vi.fn(() => ({ select }));
		const update = vi.fn(() => ({ eq }));
		const insert = vi.fn();
		const locals = localsWith({ from: vi.fn(() => ({ update, insert })) }, { id: 'user-1' });
		const { result } = await capture(() =>
			accountActions.profile({
				request: formRequest({ displayName: 'Pseudo libre', bio: '', linkLabel: [], linkUrl: [] }),
				locals
			} as never)
		);
		expect(result).toMatchObject({ message: 'Profil enregistré.' });
		expect(update).toHaveBeenCalledWith({ display_name: 'Pseudo libre', bio: '', links: [] });
		expect(eq).toHaveBeenCalledWith('id', 'user-1');
		expect(insert).not.toHaveBeenCalled();
	});

	it('crée le profil avec une insertion s’il n’existe pas encore', async () => {
		const select = vi.fn(async () => ({ data: [], error: null }));
		const eq = vi.fn(() => ({ select }));
		const update = vi.fn(() => ({ eq }));
		const insert = vi.fn(async () => ({ error: null }));
		const locals = localsWith({ from: vi.fn(() => ({ update, insert })) }, { id: 'user-1' });
		const { result } = await capture(() =>
			accountActions.profile({
				request: formRequest({ displayName: 'Nouveau profil', bio: 'Bio', linkLabel: [], linkUrl: [] }),
				locals
			} as never)
		);
		expect(result).toMatchObject({ message: 'Profil enregistré.' });
		expect(insert).toHaveBeenCalledWith({ id: 'user-1', display_name: 'Nouveau profil', bio: 'Bio', links: [] });
	});

	it('refuse un pseudo déjà pris à la création du profil', async () => {
		const select = vi.fn(async () => ({ data: [], error: null }));
		const eq = vi.fn(() => ({ select }));
		const update = vi.fn(() => ({ eq }));
		const insert = vi.fn(async () => ({ error: { code: '23505', message: 'duplicate key' } }));
		const locals = localsWith({ from: vi.fn(() => ({ update, insert })) }, { id: 'user-1' });
		const { result } = await capture(() =>
			accountActions.profile({
				request: formRequest({ displayName: 'Yatomi', bio: '', linkLabel: [], linkUrl: [] }),
				locals
			} as never)
		);
		expect(result).toMatchObject({
			status: 409,
			data: { message: 'Ce pseudo est déjà pris. Choisis-en un autre.', error: true }
		});
	});

	it('traduit une erreur serveur en 503 lors de la mise à jour ou de l’insertion', async () => {
		const updateSelect = vi.fn(async () => ({ data: null, error: { code: '42501', message: 'permission denied' } }));
		const updateInsert = vi.fn();
		const updateLocals = localsWith(
			{
				from: vi.fn(() => ({
					update: vi.fn(() => ({ eq: vi.fn(() => ({ select: updateSelect })) })),
					insert: updateInsert
				}))
			},
			{ id: 'user-1' }
		);
		const updateFailed = await capture(() =>
			accountActions.profile({
				request: formRequest({ displayName: 'Pseudo libre', bio: '', linkLabel: [], linkUrl: [] }),
				locals: updateLocals
			} as never)
		);
		expect(updateFailed.result).toMatchObject({ status: 503, data: { error: true } });
		expect(updateInsert).not.toHaveBeenCalled();
		const insertSelect = vi.fn(async () => ({ data: [], error: null }));
		const insertFailed = await capture(() =>
			accountActions.profile({
				request: formRequest({ displayName: 'Pseudo libre', bio: '', linkLabel: [], linkUrl: [] }),
				locals: localsWith(
					{
						from: vi.fn(() => ({
							update: vi.fn(() => ({ eq: vi.fn(() => ({ select: insertSelect })) })),
							insert: vi.fn(async () => ({ error: { code: '42501', message: 'permission denied' } }))
						}))
					},
					{ id: 'user-1' }
				)
			} as never)
		);
		expect(insertFailed.result).toMatchObject({ status: 503, data: { error: true } });
	});

	it('refuse un pseudo invalide sans appeler Supabase', async () => {
		const from = vi.fn();
		const locals = localsWith({ from }, { id: 'user-1' });
		const { result } = await capture(() =>
			accountActions.profile({
				request: formRequest({ displayName: 'a', bio: '', linkLabel: [], linkUrl: [] }),
				locals
			} as never)
		);
		expect(result).toMatchObject({ status: 400, data: { error: true } });
		expect(from).not.toHaveBeenCalled();
	});
});

describe('publication d’un combat', () => {
	it('refuse un visiteur non connecté', async () => {
		const { result } = await capture(() =>
			publishActions.default({
				request: formRequest(publicationFields),
				locals: localsWith(null, null)
			} as never)
		);
		expect(result).toMatchObject({ status: 401 });
	});

	it('refuse un formulaire incomplet', async () => {
		const rpc = vi.fn();
		const { result } = await capture(() =>
			publishActions.default({
				request: formRequest({ ...publicationFields, turns: '0', videoUrl: 'pas-une-url' }),
				locals: localsWith({ rpc }, { id: 'user-1' })
			} as never)
		);
		expect(result).toMatchObject({ status: 400 });
		expect(rpc).not.toHaveBeenCalled();
	});

	it('refuse un niveau de personnage hors de 1 à 200', async () => {
		for (const level of ['0', '201', '1.5', '', 'abc']) {
			const rpc = vi.fn();
			const { result } = await capture(() =>
				publishActions.default({
					request: formRequest({ ...publicationFields, level: [level, '195'] }),
					locals: localsWith({ rpc }, { id: 'user-1' })
				} as never)
			);
			expect(result).toMatchObject({ status: 400, data: { message: expect.stringContaining('entre 1 et 200') } });
			expect(rpc).not.toHaveBeenCalled();
		}
		const rpc = vi.fn(async () => ({ data: 'nouveau-combat', error: null }));
		const accepted = await capture(() =>
			publishActions.default({
				request: formRequest({ ...publicationFields, level: ['1', '200'] }),
				locals: localsWith({ rpc }, { id: 'user-1' })
			} as never)
		);
		expect(accepted).toMatchObject({ status: 303 });
		expect(rpc).toHaveBeenCalledWith(
			'create_fight',
			expect.objectContaining({
				p_participants: [
					{ class_id: 'iop', level: 1, stuff: 'Stuff Iop' },
					{ class_id: 'cra', level: 200, stuff: null }
				]
			})
		);
	});

	it('refuse une version du jeu vide, mal formée ou trop longue', async () => {
		for (const gameVersion of ['', '   ', 'abc', '3..8', '3.8.4.9.1', 'x'.repeat(31)]) {
			const rpc = vi.fn();
			const { result } = await capture(() =>
				publishActions.default({
					request: formRequest({ ...publicationFields, gameVersion }),
					locals: localsWith({ rpc }, { id: 'user-1' })
				} as never)
			);
			expect(result).toMatchObject({ status: 400, data: { message: expect.stringContaining('version du jeu') } });
			expect(rpc).not.toHaveBeenCalled();
		}
	});

	it('publie via la RPC et redirige vers la fiche du combat', async () => {
		const rpc = vi.fn(async () => ({ data: 'nouveau-combat', error: null }));
		const { redirect, status } = await capture(() =>
			publishActions.default({
				request: formRequest(publicationFields),
				locals: localsWith({ rpc }, { id: 'user-1' })
			} as never)
		);
		expect(rpc).toHaveBeenCalledWith('create_fight', {
			p_encounter_id: 'dofindex-dungeon-8',
			p_turns: 12,
			p_duration_seconds: 3725,
			p_video_url: 'https://www.youtube.com/watch?v=abc12345',
			p_description: 'Une stratégie claire et détaillée.',
			p_game_version: '3.8.4.9',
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
		const { result } = await capture(() =>
			publishActions.default({
				request: formRequest(publicationFields),
				locals: localsWith({ rpc: vi.fn(async () => ({ data: null, error: { message: 'BANNED' } })) }, { id: 'user-1' })
			} as never)
		);
		expect(result).toMatchObject({ status: 403, data: { message: expect.stringContaining('suspendu') } });
	});

	it('bloque la publication pendant une suspension sauf pour un administrateur', async () => {
		const siteSettings = { ...DEFAULT_SITE_SETTINGS, suspendPublications: true };
		const blockedRpc = vi.fn(async (name: string) => ({ data: name === 'current_staff_role' ? null : 'nouveau-combat', error: null }));
		const blocked = await capture(() =>
			publishActions.default({
				request: formRequest(publicationFields),
				locals: localsWith({ rpc: blockedRpc, from: vi.fn(() => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) })) }, { id: 'user-1' }, { siteSettings })
			} as never)
		);
		expect(blocked.result).toMatchObject({ status: 503, data: { message: expect.stringContaining('publications') } });
		expect(blockedRpc.mock.calls.map(([name]) => name)).toEqual(['current_staff_role']);
		const allowedRpc = vi.fn(async (name: string) => ({ data: name === 'current_staff_role' ? 'admin' : 'nouveau-combat', error: null }));
		const allowed = await capture(() =>
			publishActions.default({
				request: formRequest(publicationFields),
				locals: localsWith({ rpc: allowedRpc }, { id: 'admin-1' }, { siteSettings })
			} as never)
		);
		expect(allowed).toMatchObject({ status: 303, redirect: '/combats/nouveau-combat' });
		expect(allowedRpc).toHaveBeenCalledWith('create_fight', expect.any(Object));
	});
});

const ownedFight = {
	id: 'fight-1',
	encounter_id: 'dofindex-dungeon-8',
	author_id: 'user-1',
	turns: 10,
	duration_seconds: 300,
	video_url: 'https://www.youtube.com/watch?v=abc12345',
	description: 'Ancienne description',
	game_version: '3.8.4.9'
};

function editSupabase(
	options: {
		fight?: typeof ownedFight | null;
		admin?: boolean;
		updateError?: { message: string } | null;
	} = {}
) {
	const fight = 'fight' in options ? options.fight : ownedFight;
	const rpc = vi.fn(async () => ({ data: null, error: options.updateError ?? null }));
	const from = vi.fn((table: string) => {
		const result = table === 'fights' ? { data: fight ?? null, error: null } : table === 'admin_users' ? { data: options.admin ? { id: 'admin-1' } : null, error: null } : { data: null, error: null };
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
		const { redirect, status } = await capture(() =>
			editActions.default({
				locals: localsWith(supabase, null),
				params: { id: 'fight-1' },
				request: formRequest(publicationFields)
			} as never)
		);
		expect(status).toBe(303);
		expect(redirect).toBe('/connexion');
	});

	it('refuse la modification d’un combat d’un autre auteur', async () => {
		const { supabase, rpc } = editSupabase();
		const { httpError, message } = await capture(() =>
			editActions.default({
				locals: localsWith(supabase, { id: 'autre-utilisateur' }),
				params: { id: 'fight-1' },
				request: formRequest(publicationFields)
			} as never)
		);
		expect(httpError).toBe(404);
		expect(message).toBe('Publication introuvable');
		expect(rpc).not.toHaveBeenCalled();
	});

	it('refuse un formulaire invalide sans appeler la RPC', async () => {
		const { supabase, rpc } = editSupabase();
		const { result } = await capture(() =>
			editActions.default({
				locals: localsWith(supabase, { id: 'user-1' }),
				params: { id: 'fight-1' },
				request: formRequest({ ...publicationFields, description: '' })
			} as never)
		);
		expect(result).toMatchObject({ status: 400 });
		expect(rpc).not.toHaveBeenCalled();
	});

	it('refuse un niveau invalide lors de la modification', async () => {
		const { supabase, rpc } = editSupabase();
		const { result } = await capture(() =>
			editActions.default({
				locals: localsWith(supabase, { id: 'user-1' }),
				params: { id: 'fight-1' },
				request: formRequest({ ...publicationFields, level: ['201', '195'] })
			} as never)
		);
		expect(result).toMatchObject({ status: 400, data: { message: expect.stringContaining('entre 1 et 200') } });
		expect(rpc).not.toHaveBeenCalled();
	});

	it('refuse une version du jeu manquante lors de la modification', async () => {
		const { supabase, rpc } = editSupabase();
		const { result } = await capture(() =>
			editActions.default({
				locals: localsWith(supabase, { id: 'user-1' }),
				params: { id: 'fight-1' },
				request: formRequest({ ...publicationFields, gameVersion: '' })
			} as never)
		);
		expect(result).toMatchObject({ status: 400, data: { message: expect.stringContaining('version du jeu') } });
		expect(rpc).not.toHaveBeenCalled();
	});

	it('enregistre les modifications de l’auteur via update_fight', async () => {
		const { supabase, rpc } = editSupabase();
		const { redirect, status } = await capture(() =>
			editActions.default({
				locals: localsWith(supabase, { id: 'user-1' }),
				params: { id: 'fight-1' },
				request: formRequest({ ...publicationFields, turns: '15', description: 'Description modifiée' })
			} as never)
		);
		expect(rpc).toHaveBeenCalledWith('update_fight', {
			p_fight_id: 'fight-1',
			p_encounter_id: 'dofindex-dungeon-8',
			p_turns: 15,
			p_duration_seconds: 3725,
			p_video_url: 'https://www.youtube.com/watch?v=abc12345',
			p_description: 'Description modifiée',
			p_game_version: '3.8.4.9',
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
		const { redirect, status } = await capture(() =>
			editActions.default({
				locals: localsWith(supabase, { id: 'admin-1' }),
				params: { id: 'fight-1' },
				request: formRequest(publicationFields)
			} as never)
		);
		expect(status).toBe(303);
		expect(redirect).toBe('/administration');
	});

	it('traduit une erreur de la RPC update_fight', async () => {
		const { supabase } = editSupabase({ updateError: { message: 'FORBIDDEN' } });
		const { result } = await capture(() =>
			editActions.default({
				locals: localsWith(supabase, { id: 'user-1' }),
				params: { id: 'fight-1' },
				request: formRequest(publicationFields)
			} as never)
		);
		expect(result).toMatchObject({ status: 403, data: { message: expect.stringContaining('pas le droit') } });
	});
});
