// The options of `bun run ingest`, apart from running it, so that the tests read them without calling anything.
import { parseArgs } from "node:util";

export const HELP = `Uso: bun run ingest --course <id> --module <id> --unit <n> --pdf <archivo> [opciones]

Genera una unidad a partir de su PDF y la escribe en apps/web/content/<curso>/<módulo>/.
Todo queda en draft salvo lo que aprueba el verificador; revisa la PR antes de fusionar.

El PDF se convierte una vez con pdftotext, sin IA, y se guarda a su lado. Lo que termina cada apartado se guarda en
<ITER_SOURCES_DIR>/.iter-ingest/<unidad>/: si la ejecución se para, el mismo comando sigue donde se quedó.

Opciones:
  --course <id>          Curso, por ejemplo integracion-social
  --module <id>          Módulo, por ejemplo cis
  --unit <n>             Número de la unidad, por ejemplo 1
  --pdf <archivo>        Nombre del PDF dentro de ITER_SOURCES_DIR, sin ruta
  --replace              Sustituye la unidad si ya existe (sin esto, se niega)
  --add-activities       No genera la unidad: añade a cada concepto las actividades que le faltan
  --sections <números>   Solo esos apartados, separados por comas (1.1,2.3), para medir; no escribe la unidad
  --api                  Usa la API de Anthropic en lotes en vez de la suscripción de Claude Code
  --fresh                Descarta lo guardado de una ejecución anterior y empieza de cero
  --concurrency <n>      Apartados a la vez (por defecto 2; con --api, todos)
  --report <archivo>     Además, guarda el informe en ese archivo
  -h, --help             Esta ayuda

Necesita en local:
  - ITER_SOURCES_DIR en scripts/ingest/.env: la carpeta del material, fuera del repo
  - Sin --api: Claude Code instalado y con sesión iniciada
  - Con --api: \`ant auth login\` o ANTHROPIC_API_KEY
  - pdftotext (Poppler o Xpdf), que convierte el PDF sin IA
  - Opcional: ITER_MODEL_STRUCTURE, ITER_MODEL_GENERATE e ITER_MODEL_VERIFY, para cambiar de modelo`;

export type CliOptions = {
	course: string;
	module: string;
	unit: number;
	pdf: string;
	replace: boolean;
	addActivities: boolean;
	sections: string[] | null;
	api: boolean;
	fresh: boolean;
	concurrency: number;
	report: string | null;
};

/** Sections at once with the API: all of them, so that each phase is one batch. */
export const API_CONCURRENCY = 1000;

/** The options, `help` when asked for, or what is wrong with them. */
export function parseCli(argv: string[]): CliOptions | { help: true } | { error: string } {
	let values: Record<string, string | boolean | undefined>;
	try {
		values = parseArgs({
			args: argv,
			options: {
				course: { type: "string" },
				module: { type: "string" },
				unit: { type: "string" },
				pdf: { type: "string" },
				replace: { type: "boolean", default: false },
				"add-activities": { type: "boolean", default: false },
				sections: { type: "string" },
				api: { type: "boolean", default: false },
				fresh: { type: "boolean", default: false },
				concurrency: { type: "string" },
				report: { type: "string" },
				help: { type: "boolean", short: "h", default: false },
			},
			strict: true,
		}).values;
	} catch (error) {
		return { error: error instanceof Error ? error.message : String(error) };
	}
	if (values.help) return { help: true };
	const unit = Number(values.unit);
	if (!values.course || !values.module || !values.pdf || !Number.isInteger(unit) || unit < 1)
		return { error: "Faltan opciones o no valen: --course, --module, --unit y --pdf son obligatorias." };
	const api = values.api === true;
	const concurrency =
		values.concurrency === undefined ? (api ? API_CONCURRENCY : 2) : Number(values.concurrency);
	if (!Number.isInteger(concurrency) || concurrency < 1)
		return { error: "--concurrency tiene que ser un número entero desde 1." };
	const addActivities = values["add-activities"] === true;
	if (addActivities && values.replace)
		return { error: "--add-activities no sustituye la unidad: quita --replace." };
	let sections: string[] | null = null;
	if (typeof values.sections === "string") {
		sections = values.sections
			.split(",")
			.map((s) => s.trim())
			.filter(Boolean);
		if (sections.length === 0 || sections.some((s) => !/^\d+(\.\d+)*$/.test(s)))
			return { error: "--sections son números de apartado separados por comas, como 1.1,2.3." };
	}
	return {
		course: values.course as string,
		module: values.module as string,
		unit,
		pdf: values.pdf as string,
		replace: values.replace === true,
		addActivities,
		sections,
		api,
		fresh: values.fresh === true,
		concurrency,
		report: typeof values.report === "string" ? values.report : null,
	};
}

const quote = (arg: string) => (/^[\w.,:/=-]+$/.test(arg) ? arg : `"${arg.replaceAll('"', '\\"')}"`);

/** The command that goes on with a run: the same one, without `--fresh`, which would throw away what it saved. */
export function resumeCommand(argv: readonly string[]): string {
	return ["bun", "run", "ingest", ...argv.filter((a) => a !== "--fresh").map(quote)].join(" ");
}
