// Server environment, validated with Zod the first time it is used and not while building: the CI and `next build`
// run without secrets (design.md of bootstrap-platform, decision 4).
import { z } from "zod";

/** `ITER_ALLOWED_EMAILS`: comma-separated, compared in lower case; empty means anyone with a Google account. */
const allowedEmails = z
	.string()
	.optional()
	.transform((s) =>
		(s ?? "")
			.split(",")
			.map((e) => e.trim().toLowerCase())
			.filter(Boolean),
	)
	.pipe(z.array(z.email("no es un correo")));

export const envSchema = z.object({
	DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, "tiene que ser una URL de Postgres"),
	BETTER_AUTH_SECRET: z.string().min(32, "al menos 32 caracteres"),
	BETTER_AUTH_URL: z.url(),
	GOOGLE_CLIENT_ID: z.string().min(1),
	GOOGLE_CLIENT_SECRET: z.string().min(1),
	ITER_ALLOWED_EMAILS: allowedEmails,
});

/** The validated server environment. */
export type Env = z.infer<typeof envSchema>;

/** Validates `source`; the error names every variable that is missing or wrong, never its value. */
export function readEnv(source: Record<string, string | undefined> = process.env): Env {
	const r = envSchema.safeParse(source);
	if (r.success) return r.data;
	const problems = r.error.issues.map((i) => {
		const name = String(i.path[0] ?? "?");
		return source[name] === undefined || source[name] === "" ? `${name}: falta` : `${name}: ${i.message}`;
	});
	throw new Error(`Variables de entorno que faltan o no valen:\n- ${problems.join("\n- ")}`);
}

let cache: Env | undefined;

/** The environment, validated on the first call and reused after it. */
export function env(): Env {
	cache ??= readEnv();
	return cache;
}
