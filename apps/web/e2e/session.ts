import { createHmac, randomUUID } from "node:crypto";
import type { BrowserContext } from "@playwright/test";
import pg from "pg";
import { E2E_AUTH_SECRET, E2E_DATABASE_URL, PORT } from "./setup";

// A real better-auth session for the e2e: user, Google account and session in Postgres, and the cookie signed the way
// better-auth signs it (`token.signature`, HMAC-SHA256 in base64). Without going through Google, and without any
// backdoor in the app (design.md of bootstrap-platform, decision 8).

/** The cookie name over http; in production it carries the `__Secure-` prefix. */
export const SESSION_COOKIE = "better-auth.session_token";

function signCookie(token: string): string {
	const signature = createHmac("sha256", E2E_AUTH_SECRET).update(token).digest("base64");
	return encodeURIComponent(`${token}.${signature}`);
}

export interface E2EUser {
	userId: string;
	name: string;
	token: string;
	/** Whether the session is still in the database. */
	sessionExists(): Promise<boolean>;
	/** Puts the session cookie in `context`. */
	signIn(context: BrowserContext): Promise<void>;
	remove(): Promise<void>;
}

async function withDb<T>(fn: (db: pg.Client) => Promise<T>): Promise<T> {
	const db = new pg.Client({ connectionString: E2E_DATABASE_URL });
	await db.connect();
	try {
		return await fn(db);
	} finally {
		await db.end();
	}
}

/** A person with a 30-day session. Each test creates its own. */
export async function createUser(name = "Ana García"): Promise<E2EUser> {
	const userId = `e2e-${randomUUID()}`;
	const token = randomUUID().replaceAll("-", "");
	const now = new Date();
	const expires = new Date(now.getTime() + 30 * 86_400_000);
	await withDb(async (db) => {
		await db.query(
			'insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") values ($1, $2, $3, true, $4, $4)',
			[userId, name, `${userId}@e2e.iter`, now],
		);
		await db.query(
			'insert into account (id, "accountId", "providerId", "userId", "createdAt", "updatedAt") values ($1, $2, $3, $4, $5, $5)',
			[`${userId}-acc`, userId, "google", userId, now],
		);
		await db.query(
			'insert into session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") values ($1, $2, $3, $4, $5, $5)',
			[`${userId}-ses`, token, userId, expires, now],
		);
	});
	return {
		userId,
		name,
		token,
		sessionExists: () =>
			withDb(
				async (db) =>
					((await db.query("select 1 from session where token = $1", [token])).rowCount ?? 0) > 0,
			),
		signIn: (context) =>
			context.addCookies([
				{
					name: SESSION_COOKIE,
					value: signCookie(token),
					url: `http://localhost:${PORT}`,
					httpOnly: true,
					sameSite: "Lax",
				},
			]),
		// Sessions and accounts go with the user (on delete cascade)
		remove: () =>
			withDb(async (db) => void (await db.query('delete from "user" where id = $1', [userId]))),
	};
}
