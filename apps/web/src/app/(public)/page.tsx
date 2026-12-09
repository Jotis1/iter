import type { Metadata } from "next";
import { GoogleSignIn } from "@/features/auth/google-sign-in";
import { t } from "@/lib/messages";
import { publicMetadata } from "@/lib/metadata";

export const metadata: Metadata = publicMetadata("/", t("landing.metaTitle"), t("landing.metaDescription"));

export default function Landing() {
	return (
		<section className="flex max-w-paragraph flex-col gap-6">
			<h1 className="font-display text-display-md font-semibold text-primary md:text-display-lg">
				{t("landing.title")}
			</h1>
			<p className="text-lg text-tertiary md:text-xl">{t("landing.body")}</p>
			<div className="flex flex-col items-start gap-3">
				<GoogleSignIn label={t("signIn.button")} />
				<p className="text-sm text-tertiary">{t("landing.free")}</p>
			</div>
		</section>
	);
}
