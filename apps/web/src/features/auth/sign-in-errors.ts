// The notices of the sign-in page, by the `error` it receives: Google's and better-auth's own codes, and Iter's.
import type { MessageKey } from "@/lib/messages";

/** Iter's own codes, for what fails before or after Google. */
export const SIGN_IN_ERRORS = {
	tooMany: "too_many_attempts",
	failed: "sign_in_failed",
	notAllowed: "account_not_allowed",
} as const;

/** A notice of the sign-in page: its title and text in the catalogue. */
export interface SignInNotice {
	/** Key of the title. */
	title: MessageKey;
	/** Key of the text. */
	body: MessageKey;
}

/** The notice for an `error` query value; `null` when there is none. Unknown codes read as a plain failure. */
export function signInNotice(error: string | undefined): SignInNotice | null {
	if (!error) return null;
	// Google answers `access_denied` when the person cancels on its screen
	if (error === "access_denied") return { title: "signIn.cancelledTitle", body: "signIn.cancelledBody" };
	if (error === SIGN_IN_ERRORS.notAllowed)
		return { title: "signIn.closedTitle", body: "signIn.closedBody" };
	if (error === SIGN_IN_ERRORS.tooMany) return { title: "signIn.tooManyTitle", body: "signIn.tooManyBody" };
	return { title: "signIn.failedTitle", body: "signIn.failedBody" };
}
