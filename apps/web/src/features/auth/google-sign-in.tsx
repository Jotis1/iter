"use client";

import { SocialGoogleLogo } from "@jotis-me/assets/logos";
import { SocialButton } from "@jotis-me/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { SIGN_IN_ERRORS } from "./sign-in-errors";

/**
 * The «Entrar con Google» button of Regula. It starts the Google flow and comes back to `next` (already checked by
 * `safeNext`); a failure before leaving, such as too many attempts, lands on the sign-in page with its notice.
 */
export function GoogleSignIn({ next = "/home", label }: { next?: string; label: string }) {
	const router = useRouter();
	const [busy, setBusy] = useState(false);

	async function signIn() {
		setBusy(true);
		// Loaded on click: the landing does not carry the better-auth client until someone wants to sign in (PRF-002)
		const { authClient } = await import("./auth-client");
		const { error } = await authClient.signIn.social({
			provider: "google",
			callbackURL: next,
			errorCallbackURL: "/sign-in",
		});
		if (error) {
			const code = error.status === 429 ? SIGN_IN_ERRORS.tooMany : SIGN_IN_ERRORS.failed;
			router.push(`/sign-in?error=${code}`);
			setBusy(false);
		}
	}

	return (
		<SocialButton
			provider="google"
			theme="gray"
			size="lg"
			logo={<SocialGoogleLogo />}
			disabled={busy}
			onClick={signIn}
		>
			{label}
		</SocialButton>
	);
}
