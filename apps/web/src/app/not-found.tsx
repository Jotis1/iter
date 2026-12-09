import { Button } from "@jotis-me/react";
import { SearchLg } from "@untitledui/icons";
import type { Metadata } from "next";
import { ErrorPage } from "@/components/error-page";
import { t } from "@/lib/messages";

// Next already adds `noindex` to a 404, so only the title goes here (SEO-005)
export const metadata: Metadata = { title: t("notFound.metaTitle") };

export default function NotFound() {
	return (
		<ErrorPage
			icon={SearchLg}
			title={t("notFound.title")}
			body={t("notFound.body")}
			actions={<Button href="/">{t("notFound.back")}</Button>}
		/>
	);
}
