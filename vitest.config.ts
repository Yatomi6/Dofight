import { defineConfig } from 'vitest/config';

export default defineConfig({
	test: {
		include: ['tests/unit/**/*.test.ts', 'tests/server/**/*.test.ts'],
		environment: 'node',
		coverage: {
			provider: 'v8',
			reporter: ['text', 'lcov'],
			include: ['src/lib/**/*.ts', 'src/routes/api/**/+server.ts'],
			exclude: ['src/lib/index.ts', 'src/lib/**/*.svelte.ts'],
			thresholds: {
				statements: 73,
				branches: 65,
				functions: 74,
				lines: 75
			}
		}
	}
});
