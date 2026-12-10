import { spawnSync } from "node:child_process";
import pg from "pg";
import { E2E_DATABASE_URL } from "./setup";

// Before the tests: the database of the e2e exists, has the migrations, holds no users from a run cut halfway and has
// the e2e content loaded, the same way a deployment loads the real one (design.md of lesson-reader, decision 7).
export default async function globalSetup() {
	const url = new URL(E2E_DATABASE_URL);
	const name = url.pathname.slice(1);
	const admin = new pg.Client({
		connectionString: new URL("/postgres", url).href,
		connectionTimeoutMillis: 5000,
	});
	try {
		await admin.connect();
		const exists = await admin.query("select 1 from pg_database where datname = $1", [name]);
		if (exists.rowCount === 0) await admin.query(`create database "${name.replaceAll('"', "")}"`);
	} catch (e) {
		throw new Error(
			`The Postgres of the e2e does not answer (${url.host}): ${e instanceof Error ? e.message : e}. ` +
				"Start it with `docker compose up -d`, as the README says.",
		);
	} finally {
		await admin.end().catch(() => {});
	}

	// Playwright runs this file in Node, not in Bun
	const migrate = spawnSync("bunx", ["prisma", "migrate", "deploy"], {
		env: { ...process.env, DATABASE_URL: E2E_DATABASE_URL },
		encoding: "utf8",
		shell: process.platform === "win32",
	});
	if (migrate.status !== 0) throw new Error(`prisma migrate deploy failed: ${migrate.stderr}`);

	const sync = spawnSync("bun", ["run", "scripts/sync-content.ts", "e2e/content"], {
		env: { ...process.env, DATABASE_URL: E2E_DATABASE_URL },
		encoding: "utf8",
		shell: process.platform === "win32",
	});
	if (sync.status !== 0) throw new Error(`loading the e2e content failed: ${sync.stderr || sync.stdout}`);

	const db = new pg.Client({ connectionString: E2E_DATABASE_URL });
	await db.connect();
	try {
		await db.query(`delete from "user" where id like 'e2e-%'`);
		await db.query(`delete from "rateLimit"`);
	} finally {
		await db.end();
	}
}
