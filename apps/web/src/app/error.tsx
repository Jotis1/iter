"use client";

import { Button } from "@jotis-me/react";
import { AlertCircle } from "@untitledui/icons";
import { ErrorPage } from "@/components/error-page";
import { t } from "@/lib/messages";

export default function ErrorBoundary({ reset }: { error: Error; reset: () => void }) {
	return (
		<>
			{/* A client boundary cannot export metadata: React hoists these tags to the head (SEO-005) */}
			<title>{t("error.metaTitle")}</title>
			<meta name="robots" content="noindex" />
			<ErrorPage
				icon={AlertCircle}
				title={t("error.title")}
				body={t("error.body")}
				actions={
					<>
						<Button hierarchy="secondary" href="/">
							{t("error.back")}
						</Button>
						<Button onClick={reset}>{t("error.retry")}</Button>
					</>
				}
			/>
		</>
	);
}
