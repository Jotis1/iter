"use client";
// A `matching` on screen (specs/activity-types, «Responder y corregir un emparejar»): a `Select` for each left item with
// the right items shuffled, and once corrected, each pair marked right or wrong with the right one for the wrong ones.
// The right items are named by their text: their index in the data would give the answer away.

import { Badge, Select } from "@jotis-me/react";
import type { MatchingFeedback, MatchingPrompt } from "me.jotis.iter.content";
import { useId, useState } from "react";
import type { es } from "@/data/messages/es";
import { fill } from "@/lib/fill";
import { ActivityFrame, AnswerFooter, type AnswerLabels, SELECT_PLACEHOLDER_FIX, useAnswer } from "./answer";
import type { ActivityViewProps } from "./types";

type Labels = AnswerLabels & (typeof es)["matching"];

export function MatchingActivity({
	activityId,
	position,
	prompt,
	result,
	labels,
}: ActivityViewProps<Labels>) {
	const { instruction, left, right } = prompt as MatchingPrompt;
	const [chosen, setChosen] = useState<Record<number, string>>({});
	const { graded, error, pending, submit, again, root } = useAnswer<MatchingFeedback>(
		activityId,
		result,
		labels,
		() => setChosen({}),
	);
	const titleId = useId();
	const ready = left.every((l) => chosen[l.id] !== undefined);
	// The correction in the order the left items were shown
	const corrected = graded ? left.flatMap((l) => graded.feedback.pairs.filter((p) => p.id === l.id)) : [];

	return (
		<ActivityFrame root={root} titleId={titleId} position={position} title={instruction}>
			{graded ? (
				<div className="flex flex-col gap-3">
					<ul className="flex flex-col gap-3">
						{corrected.map((pair) => (
							<li key={pair.id} className="flex flex-col gap-1">
								<span className="text-sm font-medium text-secondary">{pair.left}</span>
								<span className="flex flex-wrap items-center gap-2">
									<span className="text-sm text-secondary">{pair.chosen}</span>
									<Badge color={pair.correct ? "success" : "error"} size="sm">
										{pair.correct ? labels.right : labels.wrong}
									</Badge>
								</span>
								{pair.correct ? null : (
									<span className="text-sm text-tertiary">
										{fill(labels.correctPair, { right: pair.right })}
									</span>
								)}
							</li>
						))}
					</ul>
					<p className="text-sm text-tertiary">{graded.feedback.explanation}</p>
				</div>
			) : (
				<div className="flex flex-col gap-4">
					{left.map((l) => (
						<Select
							key={l.id}
							label={l.text}
							placeholder={labels.choose}
							options={right}
							value={chosen[l.id] ?? ""}
							className={SELECT_PLACEHOLDER_FIX}
							onChange={(value) => setChosen((current) => ({ ...current, [l.id]: value }))}
						/>
					))}
				</div>
			)}
			<AnswerFooter
				labels={labels}
				graded={graded}
				error={error}
				pending={pending}
				ready={ready}
				rightBody={labels.rightBody}
				wrongBody={labels.wrongBody}
				onCheck={() =>
					ready &&
					submit({ matches: left.map((l) => ({ left: l.id, right: chosen[l.id] as string })) })
				}
				onAgain={again}
			/>
		</ActivityFrame>
	);
}
