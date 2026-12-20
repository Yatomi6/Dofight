import adapter from '@sveltejs/adapter-vercel';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import { BASE_CSP_DIRECTIVES } from './src/lib/csp.ts';

type SvelteKitCsp = NonNullable<NonNullable<Parameters<typeof sveltekit>[0]>['csp']>;

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true)
			},

			// Nonces pour les scripts et styles générés par SvelteKit ; les directives de base
			// sont complétées par route dans hooks.server.ts (publicités, Supabase local, HMR).
			csp: {
				mode: 'nonce',
				directives: BASE_CSP_DIRECTIVES as unknown as SvelteKitCsp['directives']
			},
			adapter: adapter({ regions: ['cdg1'] })
		})
	]
});
