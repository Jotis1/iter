import { describe, expect, it } from "vitest";
import { homeView } from "@/features/reader/home";

const course = {
	id: "integracion-social",
	title: "Integración Social",
	modules: [
		{
			id: "cis",
			code: "CIS",
			title: "Contexto",
			units: [
				{ id: "cis-01", number: 1, title: "La dinámica social" },
				{ id: "cis-02", number: 2, title: "Otra" },
			],
		},
	],
};

describe("homeView", () => {
	it("shows the empty state while nothing is published", () => {
		expect(homeView([], new Map())).toEqual({ kind: "empty" });
	});

	it("lists each course with the sections read over all its units", () => {
		const progress = new Map([
			["cis-01", { read: new Set(["a", "b", "c"]), total: 22 }],
			["cis-02", { read: new Set<string>(), total: 10 }],
		]);
		expect(homeView([course], progress)).toEqual({
			kind: "courses",
			courses: [
				{
					id: course.id,
					title: course.title,
					href: "/courses/integracion-social",
					read: 3,
					total: 32,
				},
			],
		});
	});
});
