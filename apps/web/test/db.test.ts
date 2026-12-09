import { describe, expect, it } from "vitest";
import { isNeon } from "@/lib/db";

describe("isNeon", () => {
	it("recognises a Neon URL, pooled or direct", () => {
		expect(
			isNeon("postgresql://u:p@ep-cool-1234-pooler.eu-central-1.aws.neon.tech/iter?sslmode=require"),
		).toBe(true);
		expect(isNeon("postgresql://u:p@ep-cool-1234.eu-central-1.aws.neon.tech:5432/iter")).toBe(true);
	});

	it("sends any other Postgres through pg", () => {
		expect(isNeon("postgres://iter:iter@localhost:54330/iter")).toBe(false);
		expect(isNeon("postgres://u:p@db.example.com/neon.tech")).toBe(false);
	});
});
