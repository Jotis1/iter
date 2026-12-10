"use client";
// The review of a unit, one question at a time (specs/spaced-repetition, «Repaso de una unidad»). The server gives every
// question already drawn, with its options shuffled; this shows one, waits for its correction through the activity
// events and offers the next, and at the end says how many were right. The first correction of each question counts.

import { Alert, Button } from "@jotis-me/react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { ActivityEventsProvider } from "@/features/activities/events";

type Labels = { next: string; finish: string; doneTitle: string; doneBody: string; backToUnit: string };

export function ReviewSession({
	questions,
	unitHref,
	labels,
}: {
	/** Each question already rendered, in order. */
	questions: ReactNode[];
	unitHref: string;
	labels: Labels;
}) {
	const [index, setIndex] = useState(0);
	const [results, setResults] = useState<boolean[]>([]);
	const current = useRef<HTMLDivElement>(null);
	const moved = useRef(false);

	// After «Siguiente», the focus goes to the new question or to the summary, never left on a button that is gone
	useEffect(() => {
		if (!moved.current) return;
		moved.current = false;
		current.current?.focus();
	});

	const done = index >= questions.length;
	const answered = results[index] !== undefined;
	const last = index === questions.length - 1;
	const right = results.filter(Boolean).length;

	function next() {
		moved.current = true;
		setIndex(index + 1);
	}

	if (done)
		return (
			<div ref={current} tabIndex={-1} className="flex flex-col gap-4 focus:outline-none">
				<Alert
					color="success"
					title={labels.doneTitle}
					description={labels.doneBody
						.replace("{right}", String(right))
						.replace("{total}", String(questions.length))}
				/>
				<div>
					<Button href={unitHref}>{labels.backToUnit}</Button>
				</div>
			</div>
		);

	return (
		<div className="flex flex-col gap-4">
			<div ref={current} tabIndex={-1} key={index} className="focus:outline-none">
				<ActivityEventsProvider
					value={{
						onResult: (correct) =>
							setResults((all) => {
								if (all[index] !== undefined) return all;
								const copy = [...all];
								copy[index] = correct;
								return copy;
							}),
					}}
				>
					{questions[index]}
				</ActivityEventsProvider>
			</div>
			{answered ? (
				<div>
					<Button onClick={next}>{last ? labels.finish : labels.next}</Button>
				</div>
			) : null}
		</div>
	);
}
