import { describe, expect, it } from "bun:test";
import { gzipSync } from "node:zlib";
import { assetsOf, type Budget, htmlFile, overBudget, weigh } from "./page-weight";

const HTML = `<!DOCTYPE html><html><head>
<link rel="stylesheet" href="/_next/static/chunks/a.css" data-precedence="next"/>
<script src="/_next/static/chunks/x.js" async=""></script>
<script src="/_next/static/chunks/x.js" async=""></script>
<script src="https://elsewhere.example/y.js"></script>
</head><body></body></html>`;

const budget: Budget = {
	html: { default: 6 },
	css: { default: 26 },
	js: { default: 282, pages: { "/big": 400 } },
};

describe("page weight", () => {
	it("finds the scripts and sheets of /_next/static, each once", () => {
		expect(assetsOf(HTML)).toEqual({
			css: ["/_next/static/chunks/a.css"],
			js: ["/_next/static/chunks/x.js"],
		});
	});

	it("weighs HTML, CSS and JS in KiB of gzip", () => {
		const big = new Uint8Array(4096).map((_, i) => (i * 7919) % 251);
		const w = weigh("/", HTML, () => big);
		expect(w.js).toBe(Math.round((gzipSync(big).length / 1024) * 10) / 10);
		expect(w.css).toBe(w.js);
		expect(w.html).toBeGreaterThan(0);
	});

	it("passes within the budget and uses a page's own limit", () => {
		expect(overBudget([{ page: "/", html: 5.3, css: 23.1, js: 255.7 }], budget)).toEqual([]);
		expect(overBudget([{ page: "/big", html: 1, css: 1, js: 390 }], budget)).toEqual([]);
	});

	it("fails naming PRF-002 when the budget is lowered below what a page loads", () => {
		const lowered: Budget = { ...budget, js: { default: 200 } };
		expect(overBudget([{ page: "/", html: 5.3, css: 23.1, js: 255.7 }], lowered)).toEqual([
			"PRF-002: / carga 255.7 kB de js y su límite es 200 kB.",
		]);
	});

	it("knows where Next leaves each prerendered page", () => {
		expect(htmlFile("apps/web", "/").replaceAll("\\", "/")).toBe("apps/web/.next/server/app/index.html");
		expect(htmlFile("apps/web", "/privacy").replaceAll("\\", "/")).toBe(
			"apps/web/.next/server/app/privacy.html",
		);
	});
});
