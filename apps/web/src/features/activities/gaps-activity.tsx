"use client";
// A `gaps` activity on screen (specs/activity-types, «Responder y corregir completar huecos»): the text with a `Select`
// in each gap, all with the same bank shuffled, and once corrected, each gap marked right or wrong with the word that
// went there. The bank words are named by their text: their place in the data would give the answer away.

import { Badge, Select } from "@jotis-me/react";
import type { GapsFeedback, GapsPrompt } from "me.jotis.iter.content";
import { Fragment, useId, useState } from "react";
import type { es } from "@/data/messages/es";
import { fill } from "@/lib/fill";
import { ActivityFrame, AnswerFooter, type AnswerLabels, SELECT_PLACEHOLDER_FIX, useAnswer } from "./answer";
import type { ActivityViewProps } from "./types";

type Labels = AnswerLabels & (typeof es)["gaps"];

export function GapsActivity({ activityId, position, prompt, result, labels }: ActivityViewProps<Labels>) {
	const { segments, bank } = prompt as GapsPrompt;
	const gapCount = segments.filter((s) => typeof s !== "string").length;
	const [filled, setFilled] = useState<Record<number, string>>({});
	const { graded, error, pending, submit, again, root } = useAnswer<GapsFeedback>(
		activityId,
		result,
		labels,
		() => setFilled({}),
	);
	const titleId = useId();
	const ready = Array.from({ length: gapCount }, (_, i) => filled[i]).every((w) => w !== undefined);
	const gapName = (gap: number) => fill(labels.gap, { n: gap + 1 });

	return (
		<ActivityFrame root={root} titleId={titleId} position={position} title={labels.title}>
			<div className="text-md leading-10 text-secondary">
				{segments.map((s, i) =>
					typeof s === "string" ? (
						// biome-ignore lint/suspicious/noArrayIndexKey: the segments of a text never move
						<Fragment key={i}>{s}</Fragment>
					) : graded ? (
						<span key={`gap-${s.gap}`} className="font-semibold text-primary">
							{graded.feedback.gaps[s.gap]?.chosen}
						</span>
					) : (
						<Select
							key={`gap-${s.gap}`}
							size="sm"
							aria-label={gapName(s.gap)}
							placeholder={labels.choose}
							options={bank}
							value={filled[s.gap] ?? ""}
							onChange={(value) => setFilled((current) => ({ ...current, [s.gap]: value }))}
							className={`mx-1 inline-flex w-48 max-w-full align-middle ${SELECT_PLACEHOLDER_FIX}`}
						/>
					),
				)}
			</div>
			{graded ? (
				<div className="flex flex-col gap-3">
					<ul className="flex flex-col gap-3">
						{graded.feedback.gaps.map((g, i) => (
							<li key={g.expected} className="flex flex-col gap-1">
								<span className="flex flex-wrap items-center gap-2">
									<span className="text-sm text-tertiary">{gapName(i)}</span>
									<span className="text-sm font-medium text-secondary">{g.chosen}</span>
									<Badge color={g.correct ? "success" : "error"} size="sm">
										{g.correct ? labels.right : labels.wrong}
									</Badge>
								</span>
								{g.correct ? null : (
									<span className="text-sm text-tertiary">
										{fill(labels.expected, { word: g.expected })}
									</span>
								)}
							</li>
						))}
					</ul>
					<p className="text-sm text-tertiary">{graded.feedback.explanation}</p>
				</div>
			) : null}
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
					submit({ filled: Array.from({ length: gapCount }, (_, i) => filled[i] as string) })
				}
				onAgain={again}
			/>
		</ActivityFrame>
	);
}
