import { defineConfig } from 'vitest/config';

export default defineConfig({
	test: {
		include: ['src/**/*.test.ts'],
		coverage: {
			provider: 'v8',
			reporter: ['text', 'json-summary'],
			include: ['src/lib/**/*.ts'],
			exclude: [
				'src/lib/**/*.test.ts',
				'src/lib/server/db/generate-seed.ts',
				'src/lib/server/db/index.ts',
				'src/lib/server/db/schema.ts',
				'src/lib/server/db/seed-data.ts',
				'src/lib/server/db/test-d1.ts',
				'src/lib/client/**'
			],
			thresholds: {
				lines: 80,
				statements: 80,
				functions: 80,
				branches: 80
			}
		}
	}
});
