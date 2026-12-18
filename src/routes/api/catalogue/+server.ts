import { json } from '@sveltejs/kit';
import { listReferences } from '#lib/server/catalogue.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals }) => json(await listReferences(locals.supabase));
