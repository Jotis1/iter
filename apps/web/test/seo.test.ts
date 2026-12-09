import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { internalMetadata, publicMetadata } from "@/lib/metadata";

describe("metadata", () => {
	it("gives a public page its title, description, canonical and card", () => {
		const m = publicMetadata("/privacy", "Privacidad", "Qué guarda Iter.");
		expect(m.title).toEqual({ absolute: "Privacidad" });
		expect(m.description).toBe("Qué guarda Iter.");
		expect(m.alternates?.canonical).toBe("/privacy");
		expect(m.openGraph).toMatchObject({ title: "Privacidad", url: "/privacy", locale: "es_ES" });
		expect(m.twitter).toMatchObject({ card: "summary" });
	});

	it("keeps an internal page out of search engines, without canonical or card", () => {
		const m = internalMetadata("Inicio");
		expect(m.robots).toEqual({ index: false, follow: false });
		expect(m.alternates).toBeUndefined();
		expect(m.openGraph).toBeUndefined();
	});
});

describe("sitemap and robots", () => {
	it("lists only the public pages", () => {
		expect(sitemap().map((e) => e.url)).toEqual([
			"https://iter.jotis.me/",
			"https://iter.jotis.me/privacy",
		]);
	});

	it("points robots to the sitemap", () => {
		expect(robots().sitemap).toBe("https://iter.jotis.me/sitemap.xml");
	});
});
