// Copied from Scaena (public/theme-init.js). The theme before the first paint: in Regula, `dark:` follows the
// `dark-mode` class, not the system preference. A stored choice (`theme`: "light" or "dark") wins; without one, the system.
(() => {
	const root = document.documentElement;
	const media = window.matchMedia("(prefers-color-scheme: dark)");
	const stored = () => {
		try {
			const value = localStorage.getItem("theme");
			return value === "light" || value === "dark" ? value : null;
		} catch {
			return null;
		}
	};
	const apply = () => {
		const choice = stored();
		root.classList.toggle("dark-mode", choice ? choice === "dark" : media.matches);
	};
	apply();
	media.addEventListener("change", () => {
		if (!stored()) apply();
	});
})();
