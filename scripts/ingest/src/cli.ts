// `bun run ingest`: generates one unit of a course from its PDF, in local, with Claude Code (content-model-and-ingest,
// decision 6). Bun loads scripts/ingest/.env, where ITER_SOURCES_DIR lives.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { checkReplace, IngestError, pdfPath, sourcesDir } from "./config";
import { claudeModel, claudeVersion, MODEL_ID } from "./model";
import { formatReport, runIngest } from "./pipeline";

const REPO = join(import.meta.dirname, "..", "..", "..");
const CONTENT = join(REPO, "apps", "web", "content");

const HELP = `Uso: bun run ingest --course <id> --module <id> --unit <n> --pdf <archivo> [opciones]

Genera una unidad a partir de su PDF y la escribe en apps/web/content/<curso>/<módulo>/.
Todo queda en draft salvo lo que aprueba el verificador; revisa la PR antes de fusionar.

Opciones:
  --course <id>        Curso, por ejemplo integracion-social
  --module <id>        Módulo, por ejemplo cis
  --unit <n>           Número de la unidad, por ejemplo 1
  --pdf <archivo>      Nombre del PDF dentro de ITER_SOURCES_DIR, sin ruta
  --replace            Sustituye la unidad si ya existe (sin esto, se niega)
  --concurrency <n>    Apartados a la vez (por defecto 2)
  --report <archivo>   Además, guarda el informe en ese archivo (fuera del repo, si contiene algo privado)
  -h, --help           Esta ayuda

Necesita en local:
  - ITER_SOURCES_DIR en scripts/ingest/.env: la carpeta del material, fuera del repo
  - Claude Code instalado y con sesión iniciada (usa ${MODEL_ID})`;

async function main(): Promise<number> {
	const { values } = parseArgs({
		options: {
			course: { type: "string" },
			module: { type: "string" },
			unit: { type: "string" },
			pdf: { type: "string" },
			replace: { type: "boolean", default: false },
			concurrency: { type: "string", default: "2" },
			report: { type: "string" },
			help: { type: "boolean", short: "h", default: false },
		},
		strict: true,
	});
	if (values.help) {
		console.log(HELP);
		return 0;
	}
	const unit = Number(values.unit);
	const concurrency = Number(values.concurrency);
	if (!values.course || !values.module || !values.pdf || !Number.isInteger(unit) || unit < 1) {
		console.error(`Faltan opciones o no valen.\n\n${HELP}`);
		return 2;
	}
	if (!Number.isInteger(concurrency) || concurrency < 1) {
		console.error("--concurrency tiene que ser un número entero desde 1.");
		return 2;
	}

	const sources = sourcesDir(process.env, REPO);
	const pdf = pdfPath(sources, values.pdf);
	// Before creating anything or calling a model
	checkReplace(join(CONTENT, values.course, values.module), unit, values.replace);

	const claude = claudeModel(pdf);
	try {
		const report = await runIngest({
			course: values.course,
			module: values.module,
			unit,
			pdf,
			pdfName: claude.pdfName,
			contentRoot: CONTENT,
			replace: values.replace,
			model: claude.model,
			generator: {
				model: MODEL_ID,
				claudeCode: claudeVersion(),
				pipeline: (
					JSON.parse(readFileSync(join(import.meta.dirname, "..", "package.json"), "utf8")) as {
						version: string;
					}
				).version,
			},
			now: new Date(),
			concurrency,
			log: (m) => console.error(m),
		});
		const text = formatReport(report);
		console.log(text);
		if (values.report) writeFileSync(values.report, `${text}\n`);
		return report.problems.length > 0 ? 1 : 0;
	} finally {
		claude.dispose();
	}
}

try {
	process.exitCode = await main();
} catch (error) {
	console.error(error instanceof IngestError ? error.message : error);
	process.exitCode = 1;
}
