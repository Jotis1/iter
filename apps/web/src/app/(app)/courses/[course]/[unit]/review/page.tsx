import { Button, EmptyState, PageHeader } from "@jotis-me/react";
import { CheckCircle, HomeLine } from "@untitledui/icons";
import { activityType } from "me.jotis.iter.content";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { es } from "@/data/messages/es";
import { PRESENTATIONS } from "@/features/activities/registry";
import { requireSession } from "@/features/auth/session";
import { findActivities } from "@/features/reader/content";
import { getUnit } from "@/features/reader/data";
import { coursePath, reviewPath, unitPath } from "@/features/reader/paths";
import { dueConcepts } from "@/features/review/due";
import { ReviewSession } from "@/features/review/review-session";
import { db } from "@/lib/db";
import { t } from "@/lib/messages";
import { internalMetadata } from "@/lib/metadata";

// The review of a unit (specs/spaced-repetition, «Repaso de una unidad»): one test of each concept due today, most
// overdue first. Each answer is graded and saved like any other, so reloading works out again what is due.

type Props = PageProps<"/courses/[course]/[unit]/review">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { course, unit } = await params;
	const found = await getUnit(course, unit);
	return internalMetadata(
		found ? t("review.pageTitle", { number: found.unit.number }) : t("notFound.metaTitle"),
	);
}

export default async function ReviewPage({ params }: Props) {
	const { course: courseId, unit: unitId } = await params;
	const { user } = await requireSession(reviewPath(courseId, unitId));
	const view = await getUnit(courseId, unitId);
	if (!view) notFound();
	const due = (await dueConcepts(db(), user.id, [view.unit.id], new Date())).get(view.unit.id) ?? [];
	const activities = (
		await findActivities(
			db(),
			due.map((d) => d.activityId),
		)
	).flatMap((activity) => {
		const type = activityType(activity.type);
		const Presentation = PRESENTATIONS[activity.type];
		return type && Presentation ? [{ ...activity, type, Presentation }] : [];
	});
	const unitHref = unitPath(view.course.id, view.unit.id);
	const unitTitle = t("reader.unitTitle", { number: view.unit.number, title: view.unit.title });
	return (
		<AppShell user={user}>
			<div className="flex flex-col gap-8">
				<PageHeader
					breadcrumbs={[
						{ label: t("reader.home"), href: "/home", icon: HomeLine },
						{ label: view.course.title, href: coursePath(view.course.id) },
						{ label: unitTitle, href: unitHref },
						{ label: t("review.title") },
					]}
					title={t("review.pageTitle", { number: view.unit.number })}
					description={view.unit.title}
				/>
				<section aria-labelledby="today" className="flex flex-col gap-4">
					<h2 id="today" className="text-lg font-semibold text-primary">
						{t("review.todayTitle")}
					</h2>
					{/* EmptyState titles are an h3: under this h2 the heading order holds */}
					{activities.length === 0 ? (
						<EmptyState
							icon={CheckCircle}
							title={t("review.emptyTitle")}
							description={t("review.emptyBody")}
							actions={
								<Button hierarchy="secondary" href={unitHref}>
									{t("review.backToUnit")}
								</Button>
							}
						/>
					) : (
						<div className="max-w-paragraph">
							<ReviewSession
								unitHref={unitHref}
								labels={{
									next: es.review.next,
									finish: es.review.finish,
									doneTitle: es.review.doneTitle,
									doneBody: es.review.doneBody,
									backToUnit: es.review.backToUnit,
								}}
								questions={activities.map(({ id, data, type, Presentation }, index) => (
									<Presentation
										key={id}
										activityId={id}
										position={t("review.position", {
											n: index + 1,
											total: activities.length,
										})}
										prompt={type.prompt(data, Math.random)}
										result={null}
									/>
								))}
							/>
						</div>
					)}
				</section>
			</div>
		</AppShell>
	);
}
