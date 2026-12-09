import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach } from "vitest";

const VALID = join(import.meta.dirname, "fixtures", "valid");
const created: string[] = [];

afterEach(() => {
	for (const dir of created.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** A copy of the valid fixture in a temporary folder, removed after the test. */
export function validCopy(): string {
	const dir = mkdtempSync(join(tmpdir(), "iter-content-"));
	created.push(dir);
	cpSync(VALID, dir, { recursive: true });
	return dir;
}

/** Path of a file inside the fixture's only unit. */
export const unitFile = (root: string, path: string) =>
	join(root, "curso-demo", "mod", "01-unidad-demo", path);

/** Rewrites a file of `root`, replacing `from` with `to`; fails if `from` is not there. */
export function edit(path: string, from: string, to: string) {
	const text = readFileSync(path, "utf8");
	if (!text.includes(from)) throw new Error(`"${from}" is not in ${path}`);
	writeFileSync(path, text.replace(from, to));
}
