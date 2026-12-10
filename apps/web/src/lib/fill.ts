// Filling `{name}` in a message, kept apart from the catalogue so a client component can use it without loading it.

// Regula writes «1.284,50»: es-ES alone leaves four-digit numbers ungrouped, so grouping is forced
const numbers = new Intl.NumberFormat("es-ES", { useGrouping: "always" });

/**
 * A message already taken from the catalogue, such as the `labels` of a client component, with each `{name}` replaced
 * by its value, as `t()` does.
 */
export function fill(text: string, values: Record<string, string | number>): string {
	return text.replace(/\{(\w+)\}/g, (match, name: string) => {
		const value = values[name];
		if (value === undefined) return match;
		return typeof value === "number" ? numbers.format(value) : value;
	});
}
