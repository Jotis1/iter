// Configuración de Prisma 7. Las migraciones van en prisma/migrations y la URL sale de DATABASE_URL: en local, la del
// Postgres de docker compose; en Vercel, la de Neon, por su conexión directa si la hay (como Scaena).
import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";

// Node lee el .env sin dependencias (COD-015); en Vercel no hay archivo y las variables ya están puestas
if (existsSync(".env")) process.loadEnvFile(".env");

/** Host without Neon's `-pooler`: the direct and the pooled connection reach the same database. */
function baseHost(url: string | undefined): string | null {
	try {
		return url ? new URL(url).host.replace("-pooler.", ".") : null;
	} catch {
		return null;
	}
}

// Migrations through the pooler can fail on Neon, so they use the direct URL that the Vercel integration creates, but
// only when it points to the same database: a stale one left in .env must never take migrations to production
function migrationsUrl(): string | undefined {
	const url = process.env.DATABASE_URL;
	const direct = process.env.DATABASE_URL_UNPOOLED;
	return direct && baseHost(direct) === baseHost(url) ? direct : url;
}

export default defineConfig({
	schema: "prisma/schema.prisma",
	migrations: { path: "prisma/migrations" },
	datasource: { url: migrationsUrl() },
});
