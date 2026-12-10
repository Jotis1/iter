// The `t()` of the app: typed keys over the Spanish catalogue, so a missing key does not compile (design.md of
// bootstrap-platform, decision 3). With one language and no routes per language, a library would add nothing.
import { es } from "@/data/messages/es";
import { fill } from "./fill";

type Leaves<T, P extends string = ""> = {
	[K in keyof T & string]: T[K] extends string ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];

/** A key of the catalogue, such as `"home.title"`. */
export type MessageKey = Leaves<typeof es>;

/**
 * The text of `key`, with each `{name}` replaced by its value. Values fill whole messages (LOC-004): a sentence is never
 * built from pieces. Numbers are formatted for Spain (LOC-002).
 */
export function t(key: MessageKey, values: Record<string, string | number> = {}): string {
	const text = key.split(".").reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], es);
	if (typeof text !== "string") throw new Error(`Missing message: ${key}`);
	return fill(text, values);
}
