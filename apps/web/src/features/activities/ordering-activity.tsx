"use client";
// An `ordering` on screen (specs/activity-types, «Responder y corregir un ordenar»): the items shuffled, each with
// buttons to move it up and down, every move announced, and once corrected, each place marked right or wrong with what
// went there. The items are named by their text: their index in the data is their right place.

import { Badge, Button } from "@jotis-me/react";
import { ArrowDown, ArrowUp } from "@untitledui/icons";
import type { OrderingFeedback, OrderingPrompt } from "me.jotis.iter.content";
import { useEffect, useId, useRef, useState } from "react";
import type { es } from "@/data/messages/es";
import { fill } from "@/lib/fill";
import { ActivityFrame, AnswerFooter, type AnswerLabels, useAnswer } from "./answer";
import type { ActivityViewProps } from "./types";

type Labels = AnswerLabels & (typeof es)["ordering"];
type Move = "up" | "down";

export function OrderingActivity({
	activityId,
	position,
	prompt,
	result,
	labels,
}: ActivityViewProps<Labels>) {
	const { instruction, items } = prompt as OrderingPrompt;
	const [order, setOrder] = useState<string[]>(items);
	const [announcement, setAnnouncement] = useState("");
	const { graded, error, pending, submit, again, root } = useAnswer<OrderingFeedback>(
		activityId,
		result,
		labels,
		() => {
			setOrder(items);
			setAnnouncement("");
		},
	);
	const titleId = useId();
	const list = useRef<HTMLOListElement>(null);
	// The button to keep the focus on after a move: moving a row can drop the focus in some browsers
	const focusAfter = useRef<{ item: string; move: Move } | null>(null);

	useEffect(() => {
		const target = focusAfter.current;
		focusAfter.current = null;
		if (!target || !list.current) return;
		const row = [...list.current.querySelectorAll<HTMLElement>("[data-item]")].find(
			(el) => el.dataset.item === target.item,
		);
		const same = row?.querySelector<HTMLButtonElement>(`[data-move=${target.move}]`);
		const other = row?.querySelector<HTMLButtonElement>(
			`[data-move=${target.move === "up" ? "down" : "up"}]`,
		);
		(same && !same.disabled ? same : other)?.focus();
	});

	function move(index: number, to: Move) {
		const next = [...order];
		const j = to === "up" ? index - 1 : index + 1;
		const item = next[index] as string;
		[next[index], next[j]] = [next[j] as string, item];
		setOrder(next);
		focusAfter.current = { item, move: to };
		setAnnouncement(fill(labels.moved, { item, n: j + 1, total: next.length }));
	}

	return (
		<ActivityFrame root={root} titleId={titleId} position={position} title={instruction}>
			{graded ? (
				<div className="flex flex-col gap-3">
					<ol className="flex flex-col gap-3">
						{graded.feedback.positions.map((p, i) => (
							<li key={p.expected} className="flex flex-col gap-1">
								<span className="flex flex-wrap items-center gap-2">
									<span className="text-sm text-tertiary tabular-nums">{i + 1}.</span>
									<span className="text-sm font-medium text-secondary">{p.chosen}</span>
									<Badge color={p.correct ? "success" : "error"} size="sm">
										{p.correct ? labels.right : labels.wrong}
									</Badge>
								</span>
								{p.correct ? null : (
									<span className="text-sm text-tertiary">
										{fill(labels.expected, { item: p.expected })}
									</span>
								)}
							</li>
						))}
					</ol>
					<p className="text-sm text-tertiary">{graded.feedback.explanation}</p>
				</div>
			) : (
				<ol ref={list} className="flex flex-col gap-2">
					{order.map((item, i) => (
						<li
							key={item}
							data-item={item}
							className="flex items-center gap-3 rounded-lg border border-secondary px-3 py-2"
						>
							<span className="text-sm text-tertiary tabular-nums">{i + 1}.</span>
							<span className="grow text-sm font-medium text-secondary">{item}</span>
							<Button
								hierarchy="tertiary"
								size="sm"
								iconOnly={ArrowUp}
								label={fill(labels.moveUp, { item })}
								data-move="up"
								disabled={i === 0}
								onClick={() => move(i, "up")}
							/>
							<Button
								hierarchy="tertiary"
								size="sm"
								iconOnly={ArrowDown}
								label={fill(labels.moveDown, { item })}
								data-move="down"
								disabled={i === order.length - 1}
								onClick={() => move(i, "down")}
							/>
						</li>
					))}
				</ol>
			)}
			<p aria-live="polite" className="sr-only">
				{graded ? "" : announcement}
			</p>
			<AnswerFooter
				labels={labels}
				graded={graded}
				error={error}
				pending={pending}
				ready
				rightBody={labels.rightBody}
				wrongBody={labels.wrongBody}
				onCheck={() => submit({ order })}
				onAgain={again}
			/>
		</ActivityFrame>
	);
}
