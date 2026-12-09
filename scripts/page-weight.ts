// What each public page of the Next app downloads on load (PRF-002), in gzip: its HTML, the style sheets it links and the
// scripts it loads from `/_next/static`. Fails when a page goes over its limit in the budget. The pages are rendered per
// request (the CSP nonce of SEC-012), so the HTML comes from `next start` on the build; the assets, from `.next/static`.
// Regula measures its Astro output (apps/docs/scripts/page-weight.ts); Next writes something else, so this is Iter's own.
// Usage: bun run scripts/page-weight.ts [app dir] [budget file]
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

/** Bytes downloaded on load, by type, in KiB of gzip. */
export interface PageWeight {
	page: string;
	html: number;
	css: number;
	js: number;
}

type Kind = "html" | "css" | "js";

/** Limits in KiB of gzip by type: `default`, and `pages` by exact path. */
export type Budget = Record<Kind, { default: number; pages?: Record<string, number> }>;

const kib = (bytes: number) => Math.round((bytes / 1024) * 10) / 10;
const gz = (buf: Uint8Array | string) => gzipSync(buf).length;

/** The `/_next/static` assets an HTML page loads: its scripts and its style sheets, each once. */
export function assetsOf(html: string): { css: string[]; js: string[] } {
	const unique = (re: RegExp) => [...new Set([...html.matchAll(re)].map((m) => m[1] as string))];
	return {
		css: unique(/<link[^>]+rel="stylesheet"[^>]+href="(\/_next\/static\/[^"]+)"/g),
		js: unique(/<script[^>]+src="(\/_next\/static\/[^"]+)"/g),
	};
}

/** The weight of one page from its HTML, reading each asset with `read` (a URL under `/_next/static`). */
export function weigh(page: string, html: string, read: (url: string) => Uint8Array): PageWeight {
	const { css, js } = assetsOf(html);
	const sum = (urls: string[]) => kib(urls.reduce((total, url) => total + gz(read(url)), 0));
	return { page, html: kib(gz(html)), css: sum(css), js: sum(js) };
}

/** The problems of `weights` against `budget`: one line per type over its limit, naming PRF-002. */
export function overBudget(weights: PageWeight[], budget: Budget): string[] {
	const problems: string[] = [];
	for (const w of weights)
		for (const kind of ["html", "css", "js"] as const) {
			const limit = budget[kind].pages?.[w.page] ?? budget[kind].default;
			if (w[kind] > limit)
				problems.push(
					`PRF-002: ${w.page} carga ${w[kind]} kB de ${kind} y su límite es ${limit} kB.`,
				);
		}
	return problems;
}

/** Starts `next start` in `appDir` on `port` and waits until it answers; returns how to stop it. */
async function startServer(appDir: string, port: number): Promise<() => void> {
	// Next's own entry, in this process's Bun: through `bun run start` the server is a grandchild, which on Windows
	// outlives `kill()` and keeps the port and the pipes open
	const server = Bun.spawn(
		[process.execPath, "node_modules/next/dist/bin/next", "start", "-p", String(port)],
		{
			cwd: appDir,
			stdout: "ignore",
			stderr: "pipe",
		},
	);
	for (let i = 0; i < 120; i++) {
		try {
			await fetch(`http://localhost:${port}/robots.txt`);
			return () => server.kill();
		} catch {
			await Bun.sleep(500);
		}
	}
	server.kill();
	throw new Error(`next start did not answer on port ${port}: build the app first.`);
}

if (import.meta.main) {
	const appDir = process.argv[2] ?? "apps/web";
	const budget = JSON.parse(
		readFileSync(process.argv[3] ?? join(appDir, "weight-budget.json"), "utf8"),
	) as Budget & {
		pages: string[];
	};
	const port = 3300;
	const stop = await startServer(appDir, port);
	const weights: PageWeight[] = [];
	try {
		for (const page of budget.pages) {
			const res = await fetch(`http://localhost:${port}${page}`);
			if (!res.ok) throw new Error(`${page} answered ${res.status}.`);
			weights.push(
				weigh(page, await res.text(), (url) =>
					readFileSync(join(appDir, ".next/static", url.replace(/^\/_next\/static\//, ""))),
				),
			);
		}
	} finally {
		stop();
	}
	console.table(weights);
	const problems = overBudget(weights, budget);
	if (problems.length) {
		console.error(problems.join("\n"));
		process.exit(1);
	}
	console.log("Every public page is within its weight budget.");
}
