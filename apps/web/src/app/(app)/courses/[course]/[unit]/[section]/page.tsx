import { PageHeader, Pager } from "@jotis-me/react";
import { HomeLine } from "@untitledui/icons";
import { activityType } from "me.jotis.iter.content";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { PRESENTATIONS } from "@/features/activities/registry";
import { requireSession } from "@/features/auth/session";
import { lastResults } from "@/features/progress/progress";
import { getSection } from "@/features/reader/data";
import { LessonText } from "@/features/reader/lesson-text";
import { coursePath, sectionPath, unitPath } from "@/features/reader/paths";
import { db } from "@/lib/db";
import { t } from "@/lib/messages";
import { internalMetadata } from "@/lib/metadata";

type Props = PageProps<"/courses/[course]/[unit]/[section]">;

const sectionTitle = (section: { number: string; title: string }) =>
	t("reader.sectionTitle", { number: section.number, title: section.title });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { course, unit, section } = await params;
	const found = await getSection(course, unit, section);
	return internalMetadata(found ? sectionTitle(found.section) : t("notFound.metaTitle"));
}

export default async function SectionPage({ params }: Props) {
	const { course: courseId, unit: unitId, section: number } = await params;
	const { user } = await requireSession(sectionPath(courseId, unitId, number));
	const view = await getSection(courseId, unitId, number);
	if (!view) notFound();
	const results = await lastResults(db(), user.id, view.activities);
	const link = (node: { number: string; title: string } | null) =>
		node
			? { href: sectionPath(view.course.id, view.unit.id, node.number), label: sectionTitle(node) }
			: undefined;
	// Only the activities whose type the app knows how to show; the loading refuses any other, so none is left out
	const activities = view.activities.flatMap((activity) => {
		const type = activityType(activity.type);
		const Presentation = PRESENTATIONS[activity.type];
		return type && Presentation ? [{ ...activity, type, Presentation }] : [];
	});
	return (
		<AppShell user={user}>
			<article className="flex flex-col gap-8">
				<PageHeader
					breadcrumbs={[
						{ label: t("reader.home"), href: "/home", icon: HomeLine },
						{ label: view.course.title, href: coursePath(view.course.id) },
						{
							label: t("reader.unitTitle", {
								number: view.unit.number,
								title: view.unit.title,
							}),
							href: unitPath(view.course.id, view.unit.id),
						},
						{ label: sectionTitle(view.section) },
					]}
					title={sectionTitle(view.section)}
				/>
				<LessonText markdown={view.section.body} />
				{activities.length > 0 ? (
					<section aria-labelledby="practice" className="flex max-w-paragraph flex-col gap-4">
						<h2 id="practice" className="font-display text-display-xs font-semibold text-primary">
							{t("reader.practiceTitle")}
						</h2>
						<ol className="flex flex-col gap-4">
							{activities.map(({ id, data, type, Presentation }, index) => (
								<li key={id}>
									<Presentation
										activityId={id}
										position={t("reader.activityPosition", {
											n: index + 1,
											total: activities.length,
										})}
										prompt={type.prompt(data, Math.random)}
										result={results.get(id) ?? null}
									/>
								</li>
							))}
						</ol>
					</section>
				) : null}
				<Pager
					prev={link(view.previous)}
					next={link(view.next)}
					labels={{ previous: t("reader.previous"), next: t("reader.next") }}
					aria-label={t("reader.pager")}
					className="mt-6"
				/>
			</article>
		</AppShell>
	);
}
