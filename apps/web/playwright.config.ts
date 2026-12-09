import { defineConfig, devices } from "@playwright/test";
import { E2E_ENV, PORT } from "./e2e/setup";

export default defineConfig({
	testDir: "e2e",
	globalSetup: "./e2e/global-setup.ts",
	// Without retries a flaky test fails instead of passing in silence (TST-004)
	retries: 0,
	use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
	projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
	webServer: {
		command: `bun run build && bun run start -p ${PORT}`,
		url: `http://localhost:${PORT}`,
		reuseExistingServer: !process.env.CI,
		timeout: 180_000,
		env: E2E_ENV,
	},
});
