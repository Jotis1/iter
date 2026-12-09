// Before the database tests: their database exists and has the migrations. Its URL is SYNC_DATABASE_URL, or a
// database of its own in the docker compose Postgres.
import { spawnSync } from "node:child_process";
import pg from "pg";

export const SYNC_DATABASE_URL =
	process.env.SYNC_DATABASE_URL ?? "postgres://iter:iter@localhost:54330/iter_sync";

export default async function setup() {
	const url = new URL(SYNC_DATABASE_URL);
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
			`The Postgres of the tests does not answer (${url.host}): ${e instanceof Error ? e.message : e}. ` +
				"Start it with `docker compose up -d`.",
		);
	} finally {
		await admin.end().catch(() => {});
	}
	const migrate = spawnSync("bunx", ["prisma", "migrate", "deploy"], {
		env: { ...process.env, DATABASE_URL: SYNC_DATABASE_URL, DATABASE_URL_UNPOOLED: "" },
		encoding: "utf8",
		shell: process.platform === "win32",
	});
	if (migrate.status !== 0) throw new Error(`prisma migrate deploy failed: ${migrate.stderr}`);
}
