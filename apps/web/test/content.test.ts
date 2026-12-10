import { join } from "node:path";
import { loadContent } from "me.jotis.iter.content";
import { describe, expect, it } from "vitest";

// The CI validates the content folder as it is in the branch, with no material and no model: what does not pass here
// would make the deployment fail when it is loaded (course-content, «Validación en el CI»).
describe("apps/web/content", () => {
	it("is valid", () => {
		const { problems } = loadContent(join(import.meta.dirname, "..", "content"));
		const list = problems.map((p) => `${p.file}${p.field ? ` (${p.field})` : ""}: ${p.message}`);
		expect(list).toEqual([]);
	});
});
