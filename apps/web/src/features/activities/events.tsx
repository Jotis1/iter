"use client";
// What an activity tells the page around it (design.md of spaced-repetition, decision 5). The review listens to know
// when a question has been corrected; the reader does not, and then nothing happens. Every activity component calls
// `useActivityEvents().onResult` after each correction.

import { createContext, useContext } from "react";

export type ActivityEvents = {
	/** Called after the server corrects an answer, with whether it was right. */
	onResult: (correct: boolean) => void;
};

const silent: ActivityEvents = { onResult: () => {} };

const Events = createContext<ActivityEvents>(silent);

/** Gives `events` to the activities inside. */
export const ActivityEventsProvider = Events.Provider;

/** The events of the page around the activity, or ones that do nothing. */
export function useActivityEvents(): ActivityEvents {
	return useContext(Events);
}
