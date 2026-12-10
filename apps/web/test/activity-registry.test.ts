import { ACTIVITY_TYPES } from "me.jotis.iter.content";
import { describe, expect, it, vi } from "vitest";
import { PRESENTATIONS } from "@/features/activities/registry";

// The components reach the server action, which reads the session: only the registry matters here
vi.mock("server-only", () => ({}));
vi.mock("@/features/progress/actions", () => ({ answerActivity: vi.fn() }));

describe("activity presentations", () => {
	it("gives every registered activity type its component in the app", () => {
		const missing = ACTIVITY_TYPES.map((t) => t.id).filter((id) => !(id in PRESENTATIONS));
		expect(missing, `types without a component: ${missing.join(", ")}`).toEqual([]);
	});
});
