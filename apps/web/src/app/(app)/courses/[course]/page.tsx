import { LinkCard, PageHeader, ProgressBar } from "@jotis-me/react";
import { HomeLine } from "@untitledui/icons";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { requireSession } from "@/features/auth/session";
import { unitsProgress } from "@/features/progress/progress";
import { getCourse } from "@/features/reader/data";
import { coursePath, percent, unitPath } from "@/features/reader/paths";
import { dueConcepts } from "@/features/review/due";
import { db } from "@/lib/db";
import { t } from "@/lib/messages";
import { internalMetadata } from "@/lib/metadata";

export async function generateMetadata({ params }: PageProps<"/courses/[course]">): Promise<Metadata> {
	const { course } = await params;
	const found = await getCourse(course);
	return internalMetadata(found?.title ?? t("notFound.metaTitle"));
}

export default async function CoursePage({ params }: PageProps<"/courses/[course]">) {
	const { course: courseId } = await params;
	const { user } = await requireSession(coursePath(courseId));
	const course = await getCourse(courseId);
	if (!course) notFound();
	const unitIds = course.modules.flatMap((m) => m.units.map((u) => u.id));
	const [progress, due] = await Promise.all([
		unitsProgress(db(), user.id, unitIds),
		dueConcepts(db(), user.id, unitIds, new Date()),
	]);
	return (
		<AppShell user={user}>
			<div className="flex flex-col gap-8">
				<PageHeader
					breadcrumbs={[
						{ label: t("reader.home"), href: "/home", icon: HomeLine },
						{ label: course.title },
					]}
					title={course.title}
				/>
				{course.modules.map((module) => (
					<section
						key={module.id}
						aria-labelledby={`module-${module.id}`}
						className="flex flex-col gap-4"
					>
						<h2 id={`module-${module.id}`} className="text-lg font-semibold text-primary">
							{t("reader.moduleTitle", { code: module.code, title: module.title })}
						</h2>
						<ul className="grid gap-4 md:grid-cols-2">
							{module.units.map((unit) => {
								const { read, total } = progress.get(unit.id) ?? {
									read: new Set(),
									total: 0,
								};
								const dueCount = due.get(unit.id)?.length ?? 0;
								const title = t("reader.unitTitle", {
									number: unit.number,
									title: unit.title,
								});
								return (
									<LinkCard
										key={unit.id}
										as="li"
										href={unitPath(course.id, unit.id)}
										title={title}
										description={
											<>
												<span className="block">
													{t("reader.progress", { read: read.size, total })}
												</span>
												{dueCount > 0 ? (
													<span className="block font-medium text-brand-secondary">
														{dueCount === 1
															? t("review.unitDueOne")
															: t("review.unitDueMany", { count: dueCount })}
													</span>
												) : null}
											</>
										}
										preview={
											<div className="px-4 pt-4">
												<ProgressBar value={percent(read.size, total)} />
											</div>
										}
									/>
								);
							})}
						</ul>
					</section>
				))}
			</div>
		</AppShell>
	);
}
