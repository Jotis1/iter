// The reader's reads for the pages, once per request: `generateMetadata` and the page ask for the same thing.
import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import { findCourse, findSection, findUnit, listCourses } from "./content";

export const getCourses = cache(() => listCourses(db()));
export const getCourse = cache((courseId: string) => findCourse(db(), courseId));
export const getUnit = cache((courseId: string, unitId: string) => findUnit(db(), courseId, unitId));
export const getSection = cache((courseId: string, unitId: string, number: string) =>
	findSection(db(), courseId, unitId, number),
);
