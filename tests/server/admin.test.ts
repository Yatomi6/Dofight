import { describe, expect, it, vi } from 'vitest';
import { getStaffRole, isAdmin, isModerator, requireAdmin, requireModerator, requireStaff } from '../../src/lib/server/admin.js';
import { createSupabaseMock } from './testSupabase.js';

function locals(overrides: { supabase?: unknown; user?: { id: string } | null; getUser?: () => Promise<{ id: string } | null> } = {}) {
	const getUser = vi.fn(overrides.getUser ?? (async () => overrides.user ?? null));
	return { locals: { supabase: overrides.supabase ?? null, getUser } as never, getUser };
}

describe('garde administrateur', () => {
	it('reconnaît un administrateur et refuse les autres comptes, les pannes et les visiteurs', async () => {
		const adminMock = createSupabaseMock({ table: () => ({ data: { id: 'admin-1' }, error: null }) });
		const admin = locals({ supabase: adminMock.supabase, user: { id: 'admin-1' } });
		await expect(isAdmin(admin.locals)).resolves.toBe(true);
		expect(admin.getUser).toHaveBeenCalledTimes(1);
		expect(adminMock.queries[0].table).toBe('admin_users');
		expect(adminMock.queries[0].eqs).toEqual([['id', 'admin-1']]);

		const memberMock = createSupabaseMock({ table: () => ({ data: null, error: null }) });
		await expect(isAdmin(locals({ supabase: memberMock.supabase, user: { id: 'membre' } }).locals)).resolves.toBe(false);
		const failureMock = createSupabaseMock({ table: () => ({ data: { id: 'admin-1' }, error: { message: 'boom' } }) });
		await expect(isAdmin(locals({ supabase: failureMock.supabase, user: { id: 'admin-1' } }).locals)).resolves.toBe(false);
		const noSupabase = locals({ user: { id: 'admin-1' } });
		await expect(isAdmin(noSupabase.locals)).resolves.toBe(false);
		const visitor = locals({ supabase: adminMock.supabase });
		await expect(isAdmin(visitor.locals)).resolves.toBe(false);
		const failingUser = locals({ supabase: adminMock.supabase, getUser: async () => Promise.reject(new Error('boom')) });
		await expect(isAdmin(failingUser.locals)).rejects.toThrow('boom');
	});

	it('redirige un visiteur vers la connexion, refuse un membre en 403 et retourne le client admin', async () => {
		const visitor = locals();
		await expect(requireAdmin(visitor.locals)).rejects.toMatchObject({ status: 303, location: '/connexion' });
		const memberMock = createSupabaseMock({ table: () => ({ data: null, error: null }) });
		const member = locals({ supabase: memberMock.supabase, user: { id: 'membre' } });
		await expect(requireAdmin(member.locals)).rejects.toMatchObject({ status: 403, body: { message: 'Accès réservé à l’administration.' } });
		const adminMock = createSupabaseMock({ table: () => ({ data: { id: 'admin-1' }, error: null }) });
		const admin = locals({ supabase: adminMock.supabase, user: { id: 'admin-1' } });
		await expect(requireAdmin(admin.locals)).resolves.toBe(adminMock.supabase);
	});
});

describe('rôles de modération', () => {
	function staffMock(roles: { admin?: boolean; moderator?: boolean } = {}, errors: { admin?: boolean; moderator?: boolean } = {}) {
		return createSupabaseMock({
			table: (table) => {
				if (table === 'admin_users') return errors.admin ? { data: null, error: { message: 'boom' } } : { data: roles.admin ? { id: 'compte-1' } : null, error: null };
				if (table === 'moderator_users') return errors.moderator ? { data: null, error: { message: 'boom' } } : { data: roles.moderator ? { id: 'compte-1' } : null, error: null };
				return { data: null, error: null };
			}
		});
	}

	it('attribue le rôle le plus élevé et reconnaît les modérateurs', async () => {
		const admin = locals({ supabase: staffMock({ admin: true, moderator: true }).supabase, user: { id: 'compte-1' } });
		await expect(getStaffRole(admin.locals)).resolves.toBe('admin');
		await expect(isModerator(admin.locals)).resolves.toBe(true);
		const moderator = locals({ supabase: staffMock({ moderator: true }).supabase, user: { id: 'compte-1' } });
		await expect(getStaffRole(moderator.locals)).resolves.toBe('moderator');
		await expect(isModerator(moderator.locals)).resolves.toBe(true);
		await expect(isAdmin(moderator.locals)).resolves.toBe(false);
		const member = locals({ supabase: staffMock().supabase, user: { id: 'compte-1' } });
		await expect(getStaffRole(member.locals)).resolves.toBeNull();
		await expect(isModerator(member.locals)).resolves.toBe(false);
		await expect(isModerator(locals({ supabase: staffMock().supabase }).locals)).resolves.toBe(false);
		const bothFail = locals({ supabase: staffMock({}, { admin: true, moderator: true }).supabase, user: { id: 'compte-1' } });
		await expect(getStaffRole(bothFail.locals)).resolves.toBeNull();
		const partialFail = locals({ supabase: staffMock({ moderator: true }, { admin: true }).supabase, user: { id: 'compte-1' } });
		await expect(getStaffRole(partialFail.locals)).resolves.toBe('moderator');
	});

	it('protège les actions staff et modérateur', async () => {
		await expect(requireStaff(locals().locals)).rejects.toMatchObject({ status: 303, location: '/connexion' });
		const member = locals({ supabase: staffMock().supabase, user: { id: 'compte-1' } });
		await expect(requireStaff(member.locals)).rejects.toMatchObject({ status: 403, body: { message: 'Accès réservé à la modération.' } });
		await expect(requireModerator(member.locals)).rejects.toMatchObject({ status: 403 });
		const moderatorMock = staffMock({ moderator: true });
		const moderator = locals({ supabase: moderatorMock.supabase, user: { id: 'compte-1' } });
		await expect(requireModerator(moderator.locals)).resolves.toBe(moderatorMock.supabase);
		await expect(requireStaff(moderator.locals)).resolves.toMatchObject({ role: 'moderator' });
		await expect(requireAdmin(moderator.locals)).rejects.toMatchObject({ status: 403 });
	});
});
