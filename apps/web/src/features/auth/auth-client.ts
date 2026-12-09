// The better-auth client of the browser: it starts the Google flow and closes the session.
import { createAuthClient } from "better-auth/react";

/** The browser side of better-auth, on the same origin as the app. */
export const authClient = createAuthClient();
