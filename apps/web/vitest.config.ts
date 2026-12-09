import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
	resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
	// The tests that need Postgres (`*.db.test.ts`) run with `test:db`, in the CI job that has one
	test: { include: ["test/**/*.test.{ts,tsx}"], exclude: ["test/**/*.db.test.ts"] },
});
