import type { SupabaseClient, User } from '@supabase/supabase-js';
import type { SiteSettings } from '#lib/server/siteSettings.js';

declare global {
	namespace App {
		interface Locals {
			supabase: SupabaseClient | null;
			getUser: () => Promise<User | null>;
			siteSettings?: SiteSettings;
			suppressErrorAlert?: boolean;
		}
	}
}

export {};
