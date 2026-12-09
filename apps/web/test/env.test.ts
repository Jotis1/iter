import { describe, expect, it } from "vitest";
import { readEnv } from "@/lib/env";

const valid = {
	DATABASE_URL: "postgres://iter:iter@localhost:54330/iter",
	BETTER_AUTH_SECRET: "a".repeat(32),
	BETTER_AUTH_URL: "http://localhost:3000",
	GOOGLE_CLIENT_ID: "id",
	GOOGLE_CLIENT_SECRET: "secret",
};

describe("readEnv", () => {
	it("names a missing variable without showing any value", () => {
		const { GOOGLE_CLIENT_SECRET: _, ...rest } = valid;
		expect(() => readEnv({ ...rest, BETTER_AUTH_SECRET: "short-secret" })).toThrow(
			/BETTER_AUTH_SECRET: al menos 32 caracteres\n- GOOGLE_CLIENT_SECRET: falta/,
		);
		expect(() => readEnv({ ...rest, BETTER_AUTH_SECRET: "short-secret" })).not.toThrow(/short-secret/);
	});

	it("reads the access list with spaces and capitals as lower-case emails", () => {
		const e = readEnv({ ...valid, ITER_ALLOWED_EMAILS: " Ana@Example.com , bea@example.com,," });
		expect(e.ITER_ALLOWED_EMAILS).toEqual(["ana@example.com", "bea@example.com"]);
	});

	it("treats a missing or empty access list as open", () => {
		expect(readEnv(valid).ITER_ALLOWED_EMAILS).toEqual([]);
		expect(readEnv({ ...valid, ITER_ALLOWED_EMAILS: "" }).ITER_ALLOWED_EMAILS).toEqual([]);
	});

	it("rejects something in the list that is not an email", () => {
		expect(() => readEnv({ ...valid, ITER_ALLOWED_EMAILS: "ana" })).toThrow(
			/ITER_ALLOWED_EMAILS: no es un correo/,
		);
	});
});
