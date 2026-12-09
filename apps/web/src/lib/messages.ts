// The `t()` of the app: typed keys over the Spanish catalogue, so a missing key does not compile (design.md of
// bootstrap-platform, decision 3). With one language and no routes per language, a library would add nothing.
import { es } from "@/data/messages/es";

type Leaves<T, P extends string = ""> = {
	[K in keyof T & string]: T[K] extends string ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];

/** A key of the catalogue, such as `"home.title"`. */
export type MessageKey = Leaves<typeof es>;

// Regula writes «1.284,50»: es-ES alone leaves four-digit numbers ungrouped, so grouping is forced
const numbers = new Intl.NumberFormat("es-ES", { useGrouping: "always" });

/**
 * The text of `key`, with each `{name}` replaced by its value. Values fill whole messages (LOC-004): a sentence is never
 * built from pieces. Numbers are formatted for Spain (LOC-002).
 */
export function t(key: MessageKey, values: Record<string, string | number> = {}): string {
	const text = key.split(".").reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], es);
	if (typeof text !== "string") throw new Error(`Missing message: ${key}`);
	return text.replace(/\{(\w+)\}/g, (match, name: string) => {
		const value = values[name];
		if (value === undefined) return match;
		return typeof value === "number" ? numbers.format(value) : value;
	});
}
