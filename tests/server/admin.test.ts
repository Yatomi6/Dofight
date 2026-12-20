import { describe, expect, it, vi } from 'vitest';
import { isAdmin, requireAdmin } from '../../src/lib/server/admin.js';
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
