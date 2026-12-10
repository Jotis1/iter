import { describe, expect, it } from "vitest";
import { API_CONCURRENCY, parseCli, resumeCommand } from "../src/args";

const base = ["--course", "integracion-social", "--module", "cis", "--unit", "1", "--pdf", "CIS 01.pdf"];

describe("parseCli", () => {
	it("reads a run with the subscription, by default", () => {
		expect(parseCli(base)).toMatchObject({
			unit: 1,
			api: false,
			concurrency: 2,
			sections: null,
			addActivities: false,
		});
	});

	it("reads --api, --add-activities, --sections and --fresh", () => {
		expect(
			parseCli([...base, "--api", "--add-activities", "--sections", "1.1, 2.3", "--fresh"]),
		).toMatchObject({
			api: true,
			addActivities: true,
			sections: ["1.1", "2.3"],
			fresh: true,
			concurrency: API_CONCURRENCY,
		});
	});

	it("refuses what does not make sense", () => {
		expect(parseCli(base.slice(2))).toHaveProperty("error");
		expect(parseCli([...base, "--sections", "uno"])).toHaveProperty("error");
		expect(parseCli([...base, "--add-activities", "--replace"])).toHaveProperty("error");
		expect(parseCli([...base, "--concurrency", "0"])).toHaveProperty("error");
		expect(parseCli([...base, "--otra"])).toHaveProperty("error");
		expect(parseCli(["--help"])).toEqual({ help: true });
	});
});

describe("resumeCommand", () => {
	it("repeats the command without --fresh", () => {
		expect(resumeCommand([...base, "--fresh", "--api"])).toBe(
			'bun run ingest --course integracion-social --module cis --unit 1 --pdf "CIS 01.pdf" --api',
		);
	});
});
