// What the e2e share: the server's port and environment, and the Postgres of the tests. Locally it is a database of its
// own inside the docker compose Postgres; in the CI, the service of the workflow (E2E_DATABASE_URL).

export const PORT = 3100;

export const E2E_DATABASE_URL =
	process.env.E2E_DATABASE_URL ?? "postgres://iter:iter@localhost:54330/iter_e2e";

/** The secret the e2e server signs its cookies with, so the tests can sign their own sessions. */
export const E2E_AUTH_SECRET = "secreto-de-pruebas-e2e-de-32-caracteres";

/** Fake values: nothing in the e2e talks to Google, and the sessions are written in the database. */
export const E2E_ENV = {
	DATABASE_URL: E2E_DATABASE_URL,
	BETTER_AUTH_SECRET: E2E_AUTH_SECRET,
	BETTER_AUTH_URL: `http://localhost:${PORT}`,
	GOOGLE_CLIENT_ID: "e2e",
	GOOGLE_CLIENT_SECRET: "e2e",
	ITER_ALLOWED_EMAILS: "",
};
