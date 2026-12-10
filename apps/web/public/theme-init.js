// The theme before the first paint, as Regula's site does it (ThemeScript.astro): in Regula, `dark:` follows the
// `dark-mode` class, not the system preference. A stored choice (`iter-tema`: "claro" or "oscuro") wins; without one,
// the choice is "sistema" and the system decides, also when it changes with the page open. The choice is left in
// `data-tema` of <html>. Choosing is in `src/features/theme/theme.ts`.
(() => {
	const root = document.documentElement;
	const media = window.matchMedia("(prefers-color-scheme: dark)");
	const choice = () => {
		try {
			const value = localStorage.getItem("iter-tema");
			return value === "claro" || value === "oscuro" ? value : "sistema";
		} catch {
			return "sistema";
		}
	};
	const apply = () => {
		const current = choice();
		root.classList.toggle("dark-mode", current === "sistema" ? media.matches : current === "oscuro");
		root.dataset.tema = current;
	};
	apply();
	media.addEventListener("change", () => {
		if (choice() === "sistema") {
			apply();
			window.dispatchEvent(new CustomEvent("iter:theme"));
		}
	});
})();
