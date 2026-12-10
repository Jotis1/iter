// `bun run ingest`: generates one unit of a course from its PDF, or adds activities to it, in local (ingest-api).
// Bun loads scripts/ingest/.env, where ITER_SOURCES_DIR lives.
import { readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { VERSION as SDK_VERSION } from "@anthropic-ai/sdk/version";
import { unitId } from "me.jotis.iter.content";
import { runAddActivities } from "./add-activities";
import { batchModel, checkCredentials, sdkBatchClient } from "./api";
import { HELP, parseCli, resumeCommand } from "./args";
import { checkReplace, IngestError, pdfPath, sourcesDir } from "./config";
import { claudeModel, claudeVersion, ModelUnavailable } from "./model";
import { modelsFor } from "./models";
import { formatReport, runIngest } from "./pipeline";

const REPO = join(import.meta.dirname, "..", "..", "..");
const CONTENT = join(REPO, "apps", "web", "content");

async function main(): Promise<number> {
	const argv = process.argv.slice(2);
	const cli = parseCli(argv);
	if ("help" in cli) {
		console.log(HELP);
		return 0;
	}
	if ("error" in cli) {
		console.error(`${cli.error}\n\n${HELP}`);
		return 2;
	}

	const sources = sourcesDir(process.env, REPO);
	const pdf = pdfPath(sources, cli.pdf);
	// Before creating anything or calling a model
	if (!cli.addActivities) checkReplace(join(CONTENT, cli.course, cli.module), cli.unit, cli.replace);
	const models = modelsFor(process.env);
	const workDir = join(sources, ".iter-ingest", unitId(cli.module, cli.unit));
	const log = (m: string) => console.error(m);

	if (cli.api) await checkCredentials(models.generate);
	const model = cli.api
		? batchModel({ client: sdkBatchClient(), models, workDir, log })
		: claudeModel(models);
	const options = {
		course: cli.course,
		module: cli.module,
		unit: cli.unit,
		pdf,
		pdfName: basename(pdf),
		contentRoot: CONTENT,
		replace: cli.replace,
		model,
		workDir,
		fresh: cli.fresh,
		only: cli.sections,
		generator: {
			models,
			...(cli.api ? { sdk: SDK_VERSION } : { claudeCode: claudeVersion() }),
			pipeline: (
				JSON.parse(readFileSync(join(import.meta.dirname, "..", "package.json"), "utf8")) as {
					version: string;
				}
			).version,
		},
		billing: cli.api
			? ({ batch: true, cacheTtl: "1h" } as const)
			: ({ batch: false, cacheTtl: "5m" } as const),
		resumeCommand: resumeCommand(argv),
		now: new Date(),
		concurrency: cli.concurrency,
		log,
	};
	const report = cli.addActivities ? await runAddActivities(options) : await runIngest(options);
	const text = formatReport(report);
	console.log(text);
	if (cli.report) writeFileSync(cli.report, `${text}\n`);
	// With --sections the other sections are missing on purpose
	const finished =
		report.problems.length === 0 &&
		!report.stopped &&
		(report.only !== null || report.missing.length === 0);
	return finished ? 0 : 1;
}

try {
	process.exitCode = await main();
} catch (error) {
	console.error(error instanceof IngestError || error instanceof ModelUnavailable ? error.message : error);
	process.exitCode = 1;
}
