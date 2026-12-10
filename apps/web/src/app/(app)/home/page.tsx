import { EmptyState, LinkCard, PageHeader, ProgressBar } from "@jotis-me/react";
import { BookOpen01 } from "@untitledui/icons";
import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { requireSession } from "@/features/auth/session";
import { unitsProgress } from "@/features/progress/progress";
import { getCourses } from "@/features/reader/data";
import { homeView } from "@/features/reader/home";
import { percent } from "@/features/reader/paths";
import { db } from "@/lib/db";
import { t } from "@/lib/messages";
import { internalMetadata } from "@/lib/metadata";

export const metadata: Metadata = internalMetadata(t("home.metaTitle"));

export default async function Home() {
	const { user } = await requireSession("/home");
	const firstName = user.name.split(" ")[0] || user.name;
	const courses = await getCourses();
	const progress = await unitsProgress(
		db(),
		user.id,
		courses.flatMap((c) => c.modules.flatMap((m) => m.units.map((u) => u.id))),
	);
	const view = homeView(courses, progress);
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
					{view.kind === "empty" ? (
						// EmptyState titles are an h3: under this h2 the heading order holds
						<EmptyState
							icon={BookOpen01}
							title={t("home.emptyTitle")}
							description={t("home.emptyBody")}
						/>
					) : (
						<ul className="grid gap-4 md:grid-cols-2">
							{view.courses.map((course) => (
								<LinkCard
									key={course.id}
									as="li"
									href={course.href}
									title={course.title}
									description={t("reader.progress", {
										read: course.read,
										total: course.total,
									})}
									preview={
										<div className="px-4 pt-4">
											<ProgressBar value={percent(course.read, course.total)} />
										</div>
									}
								/>
							))}
						</ul>
					)}
				</section>
			</div>
		</AppShell>
	);
}
