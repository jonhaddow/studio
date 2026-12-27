import { defineConfig } from '@playwright/test';

// End-to-end tests drive the real app in an iPad-sized Chromium. Each run
// starts a dev server on its own fresh database (e2e/reset-db.sh), signs in
// once with the dev-only sign-in, and runs the specs one at a time, because
// they share that database.
// E2E_PORT: another port, when a parallel checkout already has 5193.
const PORT = Number(process.env.E2E_PORT || 5193);

export default defineConfig({
	testDir: 'e2e',
	fullyParallel: false,
	workers: 1,
	forbidOnly: !!process.env.CI,
	reporter: [['list']],
	use: {
		baseURL: `http://localhost:${PORT}`,
		browserName: 'chromium',
		viewport: { width: 1080, height: 810 },
		hasTouch: true,
		trace: 'retain-on-failure'
	},
	projects: [
		{ name: 'setup', testMatch: /auth\.setup\.ts/ },
		{
			name: 'app',
			dependencies: ['setup'],
			use: { storageState: 'e2e/.auth/user.json' }
		}
	],
	webServer: {
		command: `./e2e/reset-db.sh && FAKE_AI=1 E2E_DB=.wrangler/e2e/v3 npx vite dev --port ${PORT} --strictPort`,
		url: `http://localhost:${PORT}/login`,
		reuseExistingServer: !!process.env.E2E_REUSE,
		timeout: 120_000
	}
});
