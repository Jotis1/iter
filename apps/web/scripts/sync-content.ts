// Loads apps/web/content/ into the database at the end of `vercel-build` (content-model-and-ingest, decision 4).
// The e2e pass the folder of their own content as the first argument.
// Only needs DATABASE_URL: locally it comes from .env, on Vercel it is already set. Exits 1, writing nothing, when the
// content does not validate, so the deployment fails.
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { describeReport, syncContent } from "../src/lib/content-sync";
import { createPrisma } from "../src/lib/db";

if (existsSync(".env")) process.loadEnvFile(".env");

const url = process.env.DATABASE_URL;
if (!url) {
	console.error("Falta DATABASE_URL: la carga del contenido necesita la base de datos.");
	process.exit(1);
}

const prisma = createPrisma(url);
try {
	const root = process.argv[2] ? resolve(process.argv[2]) : join(import.meta.dirname, "..", "content");
	const report = await syncContent(prisma, root);
	console.log(`Contenido cargado:\n${describeReport(report)}`);
} catch (error) {
	// A refused connection comes as an AggregateError with an empty message: then the whole error says more
	console.error(error instanceof Error && error.message ? error.message : error);
	process.exitCode = 1;
} finally {
	await prisma.$disconnect();
}
