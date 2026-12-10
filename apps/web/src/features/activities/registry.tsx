// Where every activity type gets its component (specs/activity-types, «Registro de tipos»). A type registered in
// `me.jotis.iter.content` without an entry here fails the app's tests.
import type { ComponentType, ReactNode } from "react";
import { es } from "@/data/messages/es";
import { TestActivity } from "./test-activity";
import type { ActivityViewProps } from "./types";

/** How the reader shows an activity of a type: its component, with its texts already given. */
export type ActivityPresentation = (props: Omit<ActivityViewProps<unknown>, "labels">) => ReactNode;

function presentation<Labels>(
	Component: ComponentType<ActivityViewProps<Labels>>,
	labels: Labels,
): ActivityPresentation {
	return (props) => <Component {...props} labels={labels} />;
}

/** The component of each activity type, by its id. */
export const PRESENTATIONS: Readonly<Record<string, ActivityPresentation>> = {
	test: presentation(TestActivity, es.test),
};
