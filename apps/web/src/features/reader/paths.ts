// The addresses of the reader (design.md of lesson-reader, decision 1). Ids and section numbers are ASCII with `-` and
// `.`, so they go in the path as they are.

/** The page of a course. */
export const coursePath = (courseId: string) => `/courses/${courseId}`;

/** The index of a unit. */
export const unitPath = (courseId: string, unitId: string) => `/courses/${courseId}/${unitId}`;

/** The review of a unit (design.md of spaced-repetition, decision 5). */
export const reviewPath = (courseId: string, unitId: string) => `/courses/${courseId}/${unitId}/review`;

/** The page of a section, by its number in the unit (`2.1.1`). */
export const sectionPath = (courseId: string, unitId: string, number: string) =>
	`/courses/${courseId}/${unitId}/${number}`;

/** Whole percent of `read` over `total`, 0 when nothing counts. */
export const percent = (read: number, total: number) => (total === 0 ? 0 : Math.round((read / total) * 100));
