"use client";
// What the components of true-false, matching, ordering and gaps share (specs/activity-types): sending the answer to
// the server, the correction, the errors, the focus after acting and the footer with «Comprobar» or «Responder otra
// vez». `TestActivity` came first and keeps its own copy.

import { Alert, Button } from "@jotis-me/react";
import { type RefObject, useEffect, useRef, useState, useTransition } from "react";
import type { es } from "@/data/messages/es";
import { answerActivity } from "@/features/progress/actions";
import { useActivityEvents } from "./events";
import type { ActivityResult } from "./types";

/** The texts every activity type shares. */
export type AnswerLabels = (typeof es)["activity"];

export type Graded<Feedback> = { correct: boolean; feedback: Feedback };

/**
 * Sends answers and keeps the correction. After checking, the focus goes to «Responder otra vez»; after «Responder
 * otra vez», to the first control of the activity, so it is never left on a button that is gone.
 */
export function useAnswer<Feedback>(
	activityId: string,
	result: ActivityResult | null,
	labels: AnswerLabels,
	onAgain: () => void,
) {
	const [graded, setGraded] = useState<Graded<Feedback> | null>(result as Graded<Feedback> | null);
	const [error, setError] = useState<string | null>(null);
	const [pending, startTransition] = useTransition();
	const events = useActivityEvents();
	const root = useRef<HTMLFieldSetElement>(null);
	const focusNext = useRef<"again" | "controls" | null>(null);

	useEffect(() => {
		const target = focusNext.current;
		focusNext.current = null;
		if (target === "again") root.current?.querySelector<HTMLElement>("[data-again]")?.focus();
		if (target === "controls")
			root.current
				?.querySelector<HTMLElement>("input, button:not([data-check]), [role=combobox]")
				?.focus();
	});

	function submit(answer: unknown) {
		startTransition(async () => {
			try {
				const sent = await answerActivity(activityId, answer);
				if (sent.ok) {
					setError(null);
					focusNext.current = "again";
					setGraded({ correct: sent.correct, feedback: sent.feedback as Feedback });
					events.onResult(sent.correct);
				} else
					setError(
						sent.reason === "session"
							? labels.errorSession
							: sent.reason === "invalid"
								? labels.errorInvalid
								: labels.errorGone,
					);
			} catch {
				setError(labels.errorUnknown);
			}
		});
	}

	function again() {
		setGraded(null);
		onAgain();
		focusNext.current = "controls";
	}

	return { graded, error, pending, submit, again, root: root as RefObject<HTMLFieldSetElement> };
}

/** The result announced to screen readers, and «Comprobar» or «Responder otra vez». */
export function AnswerFooter({
	labels,
	graded,
	error,
	pending,
	ready,
	rightBody,
	wrongBody,
	onCheck,
	onAgain,
}: {
	labels: AnswerLabels;
	graded: { correct: boolean } | null;
	error: string | null;
	pending: boolean;
	/** Whether everything has been chosen, so «Comprobar» can send. */
	ready: boolean;
	rightBody: string;
	wrongBody: string;
	onCheck: () => void;
	onAgain: () => void;
}) {
	return (
		<>
			<div aria-live="polite" className="empty:hidden">
				{error ? (
					<Alert color="error" title={labels.errorTitle} description={error} />
				) : graded ? (
					<Alert
						color={graded.correct ? "success" : "warning"}
						title={graded.correct ? labels.rightTitle : labels.wrongTitle}
						description={graded.correct ? rightBody : wrongBody}
					/>
				) : null}
			</div>
			<div>
				{graded ? (
					<Button hierarchy="secondary" data-again onClick={onAgain}>
						{labels.again}
					</Button>
				) : (
					<Button data-check onClick={onCheck} disabled={!ready} loading={pending}>
						{labels.check}
					</Button>
				)}
			</div>
		</>
	);
}

/** The frame of an activity: its position and its question or instruction, then what it holds. */
export function ActivityFrame({
	root,
	titleId,
	position,
	title,
	children,
}: {
	root: RefObject<HTMLFieldSetElement>;
	titleId: string;
	position: string;
	title: string;
	children: React.ReactNode;
}) {
	return (
		<fieldset
			ref={root}
			aria-labelledby={titleId}
			className="flex min-w-0 flex-col gap-4 rounded-xl border border-secondary bg-primary p-5"
		>
			<div className="flex flex-col gap-1">
				<p className="text-xs font-medium text-tertiary">{position}</p>
				<p id={titleId} className="text-lg font-semibold text-primary">
					{title}
				</p>
			</div>
			{children}
		</fieldset>
	);
}

/**
 * Classes for every `Select` of an activity. Regula's `Select` paints its empty text («Elige») in `text-placeholder`,
 * the same grey in both themes, which falls short of AA contrast on the dark background; `text-tertiary` is Regula's
 * token for secondary text and meets it. Remove once Regula fixes it (proposal pending, see the Regula proposals).
 */
export const SELECT_PLACEHOLDER_FIX = "[&_.text-placeholder]:text-tertiary";
