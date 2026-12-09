/** A Markdown file split into its YAML frontmatter and its body; `null` when it does not start with a frontmatter. */
export function splitFrontmatter(text: string): { frontmatter: string; body: string } | null {
	const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
	if (!match) return null;
	return { frontmatter: match[1] ?? "", body: match[2] ?? "" };
}

/** Joins a YAML frontmatter and a Markdown body into one file. */
export function joinFrontmatter(frontmatter: string, body: string): string {
	return `---\n${frontmatter.trimEnd()}\n---\n\n${body.trim()}\n`;
}
