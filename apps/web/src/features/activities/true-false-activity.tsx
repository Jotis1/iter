"use client";
// A `true-false` on screen (specs/activity-types, «Responder y corregir un verdadero o falso»): the statement, «Verdadero»
// or «Falso», and once corrected, the answer and why.

import { Badge, RadioGroup } from "@jotis-me/react";
import type { TrueFalseFeedback, TrueFalsePrompt } from "me.jotis.iter.content";
import { useId, useState } from "react";
import type { es } from "@/data/messages/es";
import { fill } from "@/lib/fill";
import { ActivityFrame, AnswerFooter, type AnswerLabels, useAnswer } from "./answer";
import type { ActivityViewProps } from "./types";

type Labels = AnswerLabels & (typeof es)["trueFalse"];

export function TrueFalseActivity({
	activityId,
	position,
	prompt,
	result,
	labels,
}: ActivityViewProps<Labels>) {
	const { statement } = prompt as TrueFalsePrompt;
	const [value, setValue] = useState<boolean | null>(null);
	const { graded, error, pending, submit, again, root } = useAnswer<TrueFalseFeedback>(
		activityId,
		result,
		labels,
		() => setValue(null),
	);
	const titleId = useId();
	const name = (v: boolean) => (v ? labels.true : labels.false);

	return (
		<ActivityFrame root={root} titleId={titleId} position={position} title={statement}>
			{graded ? (
				<div className="flex flex-col gap-1">
					<span className="flex flex-wrap items-center gap-2">
						<span className="text-sm font-medium text-secondary">
							{graded.feedback.answer ? labels.wasTrue : labels.wasFalse}
						</span>
						<Badge color={graded.correct ? "success" : "error"} size="sm">
							{fill(labels.yourChoice, { answer: name(graded.feedback.chosen) })}
						</Badge>
					</span>
					<span className="text-sm text-tertiary">{graded.feedback.explanation}</span>
				</div>
			) : (
				<RadioGroup
					aria-label={statement}
					value={value === null ? "" : String(value)}
					onChange={(v) => setValue(v === "true")}
					options={[
						{ value: "true", label: labels.true },
						{ value: "false", label: labels.false },
					]}
				/>
			)}
			<AnswerFooter
				labels={labels}
				graded={graded}
				error={error}
				pending={pending}
				ready={value !== null}
				rightBody={labels.rightBody}
				wrongBody={labels.wrongBody}
				onCheck={() => value !== null && submit({ value })}
				onAgain={again}
			/>
		</ActivityFrame>
	);
}
