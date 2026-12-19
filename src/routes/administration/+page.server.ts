import { fail } from '@sveltejs/kit';
import { z } from 'zod';
import { listReferences } from '#lib/server/catalogue.js';
import { requireAdmin } from '#lib/server/admin.js';
import type { Actions, PageServerLoad } from './$types';

const id = z.string().regex(/^[a-z0-9-]+$/).max(100);
const name = z.string().trim().min(1).max(80);
const table = z.enum(['classes', 'encounters', 'bosses', 'achievements']);
const input = z.discriminatedUnion('table', [
	z.object({ table: z.literal('classes'), id, name }),
	z.object({ table: z.literal('encounters'), id, name: z.string().trim().min(1).max(160), level: z.coerce.number().int().min(1).max(200), is_demo: z.enum(['true', 'false']) }),
	z.object({ table: z.literal('bosses'), id, name: z.string().trim().min(1).max(160), encounter_id: id }),
	z.object({ table: z.literal('achievements'), id, name: z.string().trim().min(1).max(160), encounter_id: id })
]);

export const load: PageServerLoad = async ({ locals }) =>
	listReferences(await requireAdmin(locals));

export const actions: Actions = {
	save: async ({ locals, request }) => {
		const supabase = await requireAdmin(locals);
		const parsed = input.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Vérifie les champs du formulaire.' });
		const { table: target, ...fields } = parsed.data;
		let row: Record<string, unknown> = fields;
		if (parsed.data.table === 'encounters') {
			const { id, name, level, is_demo } = parsed.data;
			const { data: existing } = await supabase.from('encounters').select('kind').eq('id', id).maybeSingle();
			if (existing && existing.kind !== 'Donjon') return fail(409, { message: 'Cette entrée n’est pas un donjon.' });
			row = { id, title: name, kind: 'Donjon', level, is_demo: is_demo === 'true' };
		}
		const { error } = await supabase.from(target).upsert(row);
		if (error) return fail(400, { message: 'Enregistrement impossible. Vérifie les valeurs et les références.' });
		return { message: 'Entrée enregistrée.' };
	},
	remove: async ({ locals, request }) => {
		const supabase = await requireAdmin(locals);
		const parsed = z.object({ table, id }).safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { message: 'Entrée invalide.' });
		if (parsed.data.table === 'encounters') {
			const { data: existing } = await supabase.from('encounters').select('kind').eq('id', parsed.data.id).maybeSingle();
			if (existing && existing.kind !== 'Donjon') return fail(409, { message: 'Cette entrée n’est pas un donjon.' });
		}
		const { error } = await supabase.from(parsed.data.table).delete().eq('id', parsed.data.id);
		if (error) return fail(409, { message: 'Suppression impossible. Cette entrée est peut-être utilisée par un combat.' });
		return { message: 'Entrée supprimée.' };
	}
};
