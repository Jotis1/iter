import { Alert, type AlertProps } from "@jotis-me/react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { GoogleSignIn } from "@/features/auth/google-sign-in";
import { safeNext } from "@/features/auth/next-path";
import { optionalSession } from "@/features/auth/session";
import { SIGN_IN_ERRORS, signInNotice } from "@/features/auth/sign-in-errors";
import { t } from "@/lib/messages";
import { internalMetadata } from "@/lib/metadata";

export const metadata: Metadata = internalMetadata(t("signIn.metaTitle"));

/** The colour of each notice: cancelling is not an error; a closed door or a wait is a warning. */
function noticeColor(error: string): AlertProps["color"] {
	if (error === "access_denied") return "gray";
	if (error === SIGN_IN_ERRORS.notAllowed || error === SIGN_IN_ERRORS.tooMany) return "warning";
	return "error";
}

export default async function SignIn({
	searchParams,
}: {
	searchParams: Promise<{ error?: string; next?: string }>;
}) {
	const { error, next } = await searchParams;
	const target = safeNext(next);
	// Someone who is already in has nothing to do here
	if (!error && (await optionalSession())) redirect(target);
	const notice = signInNotice(error);
	return (
		<section className="flex max-w-paragraph flex-col gap-6">
			<h1 className="font-display text-display-sm font-semibold text-primary">{t("signIn.title")}</h1>
			<p className="text-lg text-tertiary">{t("signIn.body")}</p>
			{notice && error ? (
				<Alert color={noticeColor(error)} title={t(notice.title)} description={t(notice.body)} />
			) : null}
			<div>
				<GoogleSignIn next={target} label={t("signIn.button")} />
			</div>
		</section>
	);
}
