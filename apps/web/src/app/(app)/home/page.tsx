import { EmptyState, PageHeader } from "@jotis-me/react";
import { BookOpen01 } from "@untitledui/icons";
import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { requireSession } from "@/features/auth/session";
import { t } from "@/lib/messages";
import { internalMetadata } from "@/lib/metadata";

export const metadata: Metadata = internalMetadata(t("home.metaTitle"));

export default async function Home() {
	const { user } = await requireSession("/home");
	const firstName = user.name.split(" ")[0] || user.name;
	return (
		<AppShell user={user} current="home">
			<div className="flex flex-col gap-8">
				<PageHeader
					title={t("home.title", { name: firstName })}
					description={t("home.description")}
				/>
				<section aria-labelledby="courses" className="flex flex-col gap-4">
					<h2 id="courses" className="text-lg font-semibold text-primary">
						{t("home.coursesTitle")}
					</h2>
					{/* EmptyState titles are an h3: under this h2 the heading order holds */}
					<EmptyState
						icon={BookOpen01}
						title={t("home.emptyTitle")}
						description={t("home.emptyBody")}
					/>
				</section>
			</div>
		</AppShell>
	);
}
