/** Fisher-Yates over a copy, with `random` returning numbers in [0, 1), like `Math.random`. */
export function shuffle<T>(items: readonly T[], random: () => number): T[] {
	const out = [...items];
	for (let i = out.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[out[i], out[j]] = [out[j] as T, out[i] as T];
	}
	return out;
}

/** Whether two texts are the same once trimmed and without case, which is how activities compare their pieces. */
export const sameText = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
