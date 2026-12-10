import { Alert, Badge, Button, PageHeader } from "@jotis-me/react";
import { HomeLine } from "@untitledui/icons";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { requireSession } from "@/features/auth/session";
import { unitProgress } from "@/features/progress/progress";
import { getUnit } from "@/features/reader/data";
import { coursePath, reviewPath, sectionPath, unitPath } from "@/features/reader/paths";
import type { SectionNode } from "@/features/reader/tree";
import { dueConcepts } from "@/features/review/due";
import { db } from "@/lib/db";
import { t } from "@/lib/messages";
import { internalMetadata } from "@/lib/metadata";

type Props = PageProps<"/courses/[course]/[unit]">;

const unitTitle = (unit: { number: number; title: string }) =>
	t("reader.unitTitle", { number: unit.number, title: unit.title });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { course, unit } = await params;
	const found = await getUnit(course, unit);
	return internalMetadata(found ? unitTitle(found.unit) : t("notFound.metaTitle"));
}

/** The index of the unit: every section links to its page, with its subsections inside it. */
function SectionList({
	nodes,
	href,
	read,
}: {
	nodes: SectionNode[];
	href: (n: string) => string;
	read: Set<string>;
}) {
	return (
		<ol className="flex flex-col gap-2">
			{nodes.map((node) => (
				<li key={node.id} className="flex flex-col gap-2">
					<span className="flex flex-wrap items-center gap-2">
						<Link
							href={href(node.number)}
							className="rounded-sm text-md font-medium text-secondary underline-offset-2 hover:text-primary hover:underline focus-visible:shadow-focus-ring focus-visible:outline-none"
						>
							{t("reader.sectionTitle", { number: node.number, title: node.title })}
						</Link>
						{read.has(node.id) ? (
							<Badge color="success" size="sm">
								{t("reader.read")}
							</Badge>
						) : null}
					</span>
					{node.children.length > 0 ? (
						<div className="pl-6">
							<SectionList nodes={node.children} href={href} read={read} />
						</div>
					) : null}
				</li>
			))}
		</ol>
	);
}

export default async function UnitPage({ params }: Props) {
	const { course: courseId, unit: unitId } = await params;
	const { user } = await requireSession(unitPath(courseId, unitId));
	const view = await getUnit(courseId, unitId);
	if (!view) notFound();
	const [{ read, total }, due] = await Promise.all([
		unitProgress(db(), user.id, view.unit.id),
		dueConcepts(db(), user.id, [view.unit.id], new Date()),
	]);
	const dueCount = due.get(view.unit.id)?.length ?? 0;
	const title = unitTitle(view.unit);
	return (
		<AppShell user={user}>
			<div className="flex flex-col gap-8">
				<PageHeader
					breadcrumbs={[
						{ label: t("reader.home"), href: "/home", icon: HomeLine },
						{ label: view.course.title, href: coursePath(view.course.id) },
						{ label: title },
					]}
					title={title}
					description={t("reader.progress", { read: read.size, total })}
				/>
				{dueCount > 0 ? (
					<Alert
						color="brand"
						title={dueCount === 1 ? t("review.dueOne") : t("review.dueMany", { count: dueCount })}
						description={t("review.dueBody")}
						actions={
							<Button hierarchy="link-color" href={reviewPath(view.course.id, view.unit.id)}>
								{t("review.start")}
							</Button>
						}
					/>
				) : null}
				<section aria-labelledby="sections" className="flex flex-col gap-4">
					<h2 id="sections" className="text-lg font-semibold text-primary">
						{t("reader.sectionsTitle")}
					</h2>
					<SectionList
						nodes={view.tree}
						href={(number) => sectionPath(view.course.id, view.unit.id, number)}
						read={read}
					/>
				</section>
			</div>
		</AppShell>
	);
}
