// What the home page shows (specs/app-shell, «Inicio con sesión»): the published courses with their progress, or the
// empty state while there are none. Pure, so the empty case is tested without emptying the e2e database.
import type { UnitProgress } from "@/features/progress/progress";
import { sumProgress } from "@/features/progress/progress";
import type { CourseOutline } from "./content";
import { coursePath } from "./paths";

/** A course on the home page: where it goes and how much has been read. */
export type HomeCourse = { id: string; title: string; href: string; read: number; total: number };

export type HomeView = { kind: "empty" } | { kind: "courses"; courses: HomeCourse[] };

/** The home page for these courses and the progress of the person in their units. */
export function homeView(
	courses: readonly CourseOutline[],
	progress: ReadonlyMap<string, UnitProgress>,
): HomeView {
	if (courses.length === 0) return { kind: "empty" };
	return {
		kind: "courses",
		courses: courses.map((course) => {
			const units = course.modules.flatMap((m) => m.units.map((u) => progress.get(u.id)));
			const { read, total } = sumProgress(units.filter((u) => u !== undefined));
			return { id: course.id, title: course.title, href: coursePath(course.id), read, total };
		}),
	};
}
