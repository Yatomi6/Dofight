import { redirect } from '@sveltejs/kit';
import type { EmailOtpType } from '@supabase/supabase-js';
import type { RequestHandler } from './$types';

const otpTypes: EmailOtpType[] = ['email', 'recovery', 'email_change', 'signup', 'magiclink', 'invite'];

function safeNext(value: string | null) {
	if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return '/compte';
	return value;
}

export const GET: RequestHandler = async ({ locals, url }) => {
	const code = url.searchParams.get('code');
	const tokenHash = url.searchParams.get('token_hash');
	const type = url.searchParams.get('type') as EmailOtpType | null;
	const next = safeNext(url.searchParams.get('next'));
	if (locals.supabase) {
		if (code) {
			const { error } = await locals.supabase.auth.exchangeCodeForSession(code);
			if (!error) redirect(303, next);
		} else if (tokenHash && type && otpTypes.includes(type)) {
			const { error } = await locals.supabase.auth.verifyOtp({ token_hash: tokenHash, type });
			if (!error) redirect(303, next);
		}
	}
	redirect(303, '/connexion?confirmation=error');
};
