"use client";

import { useEffect, useState } from "react";

// The theme in three states, taken from Regula's site (`apps/docs/src/lib/theme.ts`, design.md of theme-choice,
// decision 2): `localStorage` keeps "claro", "oscuro" or nothing, which is following the system. `public/theme-init.js`
// applies the same before the first paint and follows the system while nothing is stored; this is choosing afterwards.

export type ThemeChoice = "sistema" | "claro" | "oscuro";

const KEY = "iter-tema";
const EVENT = "iter:theme";

/** The choice: "claro", "oscuro", or "sistema" when nothing is stored. */
export function themeChoice(): ThemeChoice {
	let stored: string | null = null;
	try {
		stored = localStorage.getItem(KEY);
	} catch {}
	return stored === "claro" || stored === "oscuro" ? stored : "sistema";
}

/** Applies a choice and remembers it; "sistema" removes the stored one and follows the system's preference. */
export function setTheme(choice: ThemeChoice) {
	try {
		if (choice === "sistema") localStorage.removeItem(KEY);
		else localStorage.setItem(KEY, choice);
	} catch {}
	const root = document.documentElement;
	root.dataset.tema = choice;
	const dark =
		choice === "sistema" ? matchMedia("(prefers-color-scheme: dark)").matches : choice === "oscuro";
	root.classList.toggle("dark-mode", dark);
	window.dispatchEvent(new CustomEvent(EVENT));
}

/** Calls `fn` whenever the theme changes, by a choice or by the system. Returns how to stop listening. */
export function onThemeChange(fn: () => void): () => void {
	window.addEventListener(EVENT, fn);
	return () => window.removeEventListener(EVENT, fn);
}

/** The current choice and how to change it. Until hydrated it is "sistema": nothing that shows it opens before. */
export function useTheme(): [ThemeChoice, (choice: ThemeChoice) => void] {
	const [choice, setChoice] = useState<ThemeChoice>("sistema");
	useEffect(() => {
		setChoice(themeChoice());
		return onThemeChange(() => setChoice(themeChoice()));
	}, []);
	return [choice, setTheme];
}
