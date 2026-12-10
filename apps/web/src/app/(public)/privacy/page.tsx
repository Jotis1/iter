import type { Metadata } from "next";
import { t } from "@/lib/messages";
import { publicMetadata } from "@/lib/metadata";

export const metadata: Metadata = publicMetadata(
	"/privacy",
	t("privacy.metaTitle"),
	t("privacy.metaDescription"),
);

const SECTIONS = [
	{ title: "privacy.whatTitle", body: "privacy.whatBody" },
	{ title: "privacy.studyTitle", body: "privacy.studyBody" },
	{ title: "privacy.whyTitle", body: "privacy.whyBody" },
] as const;

export default function Privacy() {
	const email = t("privacy.contactEmail");
	// The whole sentence stays in the catalogue (LOC-004); only the address inside it becomes a link
	const [before = "", after = ""] = t("privacy.deleteBody", { email }).split(email);
	return (
		<article className="flex max-w-paragraph flex-col gap-8">
			<header className="flex flex-col gap-4">
				<h1 className="font-display text-display-sm font-semibold text-primary">
					{t("privacy.title")}
				</h1>
				<p className="text-lg text-tertiary">{t("privacy.intro")}</p>
			</header>
			{SECTIONS.map((s) => (
				<section key={s.title} className="flex flex-col gap-2">
					<h2 className="text-lg font-semibold text-primary">{t(s.title)}</h2>
					<p className="text-md text-tertiary">{t(s.body)}</p>
				</section>
			))}
			<section className="flex flex-col gap-2">
				<h2 className="text-lg font-semibold text-primary">{t("privacy.deleteTitle")}</h2>
				<p className="text-md text-tertiary">
					{before}
					<a className="font-semibold text-brand-secondary underline" href={`mailto:${email}`}>
						{email}
					</a>
					{after}
				</p>
			</section>
		</article>
	);
}
