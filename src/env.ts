import { defineEnvVars } from '@sveltejs/kit/env';

const optional = { schema: (value: string | undefined) => value ?? '' };

export const variables = defineEnvVars({
	SUPABASE_URL: optional,
	SUPABASE_PUBLISHABLE_KEY: optional,
	SUPABASE_ANON_KEY: optional,
	NEXT_PUBLIC_SUPABASE_URL: optional,
	NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: optional,
	NEXT_PUBLIC_SUPABASE_ANON_KEY: optional,
	ADSENSE_CLIENT: optional,
	ADSENSE_SLOT: optional,
	ADSENSE_CMP_CERTIFIED: optional,
	SITE_URL: optional,
	ERROR_WEBHOOK_URL: optional
});
