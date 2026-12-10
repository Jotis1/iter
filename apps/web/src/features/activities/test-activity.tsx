"use client";
// A `test` on screen (specs/activity-types, «Responder un test» and «Corrección del test»). It only knows the question
// and the option texts, already shuffled, until the server grades the answer; then it shows which were correct and why,
// in the same order. Each option is named by its id (its index in the data), never by where it is shown.

import { Alert, Badge, Button, Checkbox, RadioGroup } from "@jotis-me/react";
import type { TestFeedback, TestPrompt } from "me.jotis.iter.content";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import type { es } from "@/data/messages/es";
import { answerActivity } from "@/features/progress/actions";
import { useActivityEvents } from "./events";
import type { ActivityViewProps } from "./types";

type Labels = (typeof es)["test"];
type Graded = { correct: boolean; feedback: TestFeedback };

export function TestActivity({ activityId, position, prompt, result, labels }: ActivityViewProps<Labels>) {
	const { question, options, multiple } = prompt as TestPrompt;
	const [graded, setGraded] = useState<Graded | null>(result as Graded | null);
	const [selected, setSelected] = useState<number[]>([]);
	const [error, setError] = useState<string | null>(null);
	const [pending, startTransition] = useTransition();
	const events = useActivityEvents();
	const questionId = useId();
	const hintId = useId();
	const root = useRef<HTMLFieldSetElement>(null);
	// Where the focus goes after the person acts, so it is never left on a button that is gone
	const focusNext = useRef<"again" | "options" | null>(null);

	useEffect(() => {
		const target = focusNext.current;
		focusNext.current = null;
		if (target === "again") root.current?.querySelector<HTMLElement>("[data-again]")?.focus();
		if (target === "options") root.current?.querySelector<HTMLElement>("input")?.focus();
	});

	function check() {
		if (selected.length === 0) return;
		startTransition(async () => {
			try {
				const answer = await answerActivity(activityId, { selected });
				if (answer.ok) {
					setError(null);
					focusNext.current = "again";
					setGraded({ correct: answer.correct, feedback: answer.feedback as TestFeedback });
					events.onResult(answer.correct);
				} else
					setError(
						answer.reason === "session"
							? labels.errorSession
							: answer.reason === "invalid"
								? labels.errorInvalid
								: labels.errorGone,
					);
			} catch {
				setError(labels.errorUnknown);
			}
		});
	}

	function again() {
		setSelected([]);
		setGraded(null);
		focusNext.current = "options";
	}

	function toggle(id: number, on: boolean) {
		setSelected((current) => (on ? [...current, id] : current.filter((i) => i !== id)));
	}

	// The correction in the order the options were shown
	const order = new Map(options.map((option, index) => [option.id, index]));
	const corrected = graded
		? [...graded.feedback.options].sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))
		: [];

	return (
		<fieldset
			ref={root}
			aria-labelledby={questionId}
			className="flex min-w-0 flex-col gap-4 rounded-xl border border-secondary bg-primary p-5"
		>
			<div className="flex flex-col gap-1">
				<p className="text-xs font-medium text-tertiary">{position}</p>
				<p id={questionId} className="text-lg font-semibold text-primary">
					{question}
				</p>
				{multiple && !graded ? (
					<p id={hintId} className="text-sm text-tertiary">
						{labels.multiple}
					</p>
				) : null}
			</div>

			{graded ? (
				<ul className="flex flex-col gap-3">
					{corrected.map((option) => (
						<li key={option.id} className="flex flex-col gap-1">
							<span className="flex flex-wrap items-center gap-2">
								<span className="text-sm font-medium text-secondary">{option.text}</span>
								{option.correct ? (
									<Badge color="success" size="sm">
										{labels.correctOption}
									</Badge>
								) : null}
								{option.selected ? (
									<Badge color="gray" size="sm">
										{labels.yourAnswer}
									</Badge>
								) : null}
							</span>
							<span className="text-sm text-tertiary">{option.explanation}</span>
						</li>
					))}
				</ul>
			) : multiple ? (
				<div className="flex flex-col gap-3" aria-describedby={hintId}>
					{options.map((option) => (
						<Checkbox
							key={option.id}
							label={option.text}
							checked={selected.includes(option.id)}
							onChange={(event) => toggle(option.id, event.target.checked)}
						/>
					))}
				</div>
			) : (
				<RadioGroup
					aria-label={question}
					value={selected[0] === undefined ? "" : String(selected[0])}
					onChange={(value) => setSelected([Number(value)])}
					options={options.map((option) => ({ value: String(option.id), label: option.text }))}
				/>
			)}

			<div aria-live="polite" className="empty:hidden">
				{error ? (
					<Alert color="error" title={labels.errorTitle} description={error} />
				) : graded ? (
					<Alert
						color={graded.correct ? "success" : "warning"}
						title={graded.correct ? labels.rightTitle : labels.wrongTitle}
						description={graded.correct ? labels.rightBody : labels.wrongBody}
					/>
				) : null}
			</div>

			<div>
				{graded ? (
					<Button hierarchy="secondary" data-again onClick={again}>
						{labels.again}
					</Button>
				) : (
					<Button onClick={check} disabled={selected.length === 0} loading={pending}>
						{labels.check}
					</Button>
				)}
			</div>
		</fieldset>
	);
}
