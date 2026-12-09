import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Tests against a real Postgres: locally the docker compose one, in the CI the service of the browser job. They share
// one database, so they run one file at a time.
export default defineConfig({
	resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
	test: {
		include: ["test/**/*.db.test.ts"],
		globalSetup: ["test/db-setup.ts"],
		fileParallelism: false,
	},
});
