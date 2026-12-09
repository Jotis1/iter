import { existsSync, readdirSync, realpathSync } from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";

/** A problem the pipeline explains and stops at, before calling any model. */
export class IngestError extends Error {}

/** Whether `path` is `root` or inside it, comparing real paths (symlinks and junctions resolved). */
export function isInside(path: string, root: string): boolean {
	const rel = relative(realpathSync(root), realpathSync(path));
	return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
}

/**
 * The real path of the material folder, from `ITER_SOURCES_DIR`. Refuses a missing variable, a folder that does not
 * exist and a folder inside the repo: the material never enters it.
 */
export function sourcesDir(env: Record<string, string | undefined>, repoRoot: string): string {
	const dir = env.ITER_SOURCES_DIR?.trim();
	if (!dir)
		throw new IngestError(
			"Falta ITER_SOURCES_DIR: la carpeta del material, fuera del repo. Ponla en scripts/ingest/.env (mira .env.example).",
		);
	const path = resolve(dir);
	if (!existsSync(path))
		throw new IngestError(`ITER_SOURCES_DIR apunta a una carpeta que no existe: ${path}`);
	if (isInside(path, repoRoot))
		throw new IngestError(
			`ITER_SOURCES_DIR está dentro del repo (${realpathSync(path)}). El material no puede entrar en el repo: muévelo fuera y cambia la variable.`,
		);
	return realpathSync(path);
}

/** The PDF of the unit inside the material folder; only a file name, never a path that leaves the folder. */
export function pdfPath(sources: string, name: string): string {
	if (!name || /[\\/]/.test(name) || name === "." || name === "..")
		throw new IngestError(`--pdf tiene que ser solo el nombre del archivo, sin ruta: «${name}»`);
	const path = join(sources, name);
	if (!existsSync(path)) throw new IngestError(`No está el PDF en la carpeta del material: ${name}`);
	return path;
}

/** Folder name prefix of a unit: unit 1 is `01-`. */
export const unitPrefix = (unit: number) => `${String(unit).padStart(2, "0")}-`;

/** The folder of the unit inside its module, if it already exists. */
export function existingUnit(moduleDir: string, unit: number): string | null {
	if (!existsSync(moduleDir)) return null;
	const found = readdirSync(moduleDir).find((name) => name.startsWith(unitPrefix(unit)));
	return found ? join(moduleDir, found) : null;
}

/** Refuses to go on when the unit exists and `--replace` was not given; it runs before any model call. */
export function checkReplace(moduleDir: string, unit: number, replace: boolean): string | null {
	const existing = existingUnit(moduleDir, unit);
	if (existing && !replace)
		throw new IngestError(
			`La unidad ${unit} ya existe (${existing}). No se sustituye nada sin permiso: vuelve a lanzarlo con --replace para regenerarla entera.`,
		);
	return existing;
}
