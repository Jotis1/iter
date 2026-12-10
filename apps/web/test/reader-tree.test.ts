import { describe, expect, it } from "vitest";
import { neighbours, readingOrder, type SectionRow, sectionTree } from "@/features/reader/tree";

/** A section row; the parent comes from the number (`2.1.1` hangs from `2.1`). */
function row(number: string, order: number, retired = false): SectionRow {
	const parent = number.includes(".") ? number.slice(0, number.lastIndexOf(".")) : null;
	return {
		id: `u/${number}`,
		parentId: parent && `u/${parent}`,
		number,
		title: `Apartado ${number}`,
		order,
		retired,
	};
}

// The shape of unit 1 of CIS, shuffled as the database may return it
const unit = [
	row("2.1.1", 1),
	row("1.2", 2),
	row("2", 2),
	row("1", 1),
	row("2.2", 2),
	row("1.1", 1),
	row("2.1", 1),
	row("3", 3),
];

const numbers = (rows: readonly { number: string }[]) => rows.map((r) => r.number);

describe("sectionTree", () => {
	it("puts subsections inside their parent, in their order", () => {
		const tree = sectionTree(unit);
		expect(numbers(tree)).toEqual(["1", "2", "3"]);
		const two = tree[1];
		expect(numbers(two?.children ?? [])).toEqual(["2.1", "2.2"]);
		expect(numbers(two?.children[0]?.children ?? [])).toEqual(["2.1.1"]);
	});

	it("leaves out a retired section and everything under it", () => {
		const rows = unit.map((r) => (r.number === "2.1" ? { ...r, retired: true } : r));
		expect(numbers(readingOrder(sectionTree(rows)))).toEqual(["1", "1.1", "1.2", "2", "2.2", "3"]);
	});

	it("leaves out a section whose parent is not there", () => {
		const rows = unit.filter((r) => r.number !== "2");
		expect(numbers(readingOrder(sectionTree(rows)))).toEqual(["1", "1.1", "1.2", "3"]);
	});
});

describe("readingOrder", () => {
	it("reads every parent before its children", () => {
		expect(numbers(readingOrder(sectionTree(unit)))).toEqual([
			"1",
			"1.1",
			"1.2",
			"2",
			"2.1",
			"2.1.1",
			"2.2",
			"3",
		]);
	});
});

describe("neighbours", () => {
	const order = readingOrder(sectionTree(unit));

	it("goes from a parent to its first child", () => {
		expect(neighbours(order, "u/2").next?.number).toBe("2.1");
	});

	it("goes from the last child to the next parent", () => {
		expect(neighbours(order, "u/1.2").next?.number).toBe("2");
		expect(neighbours(order, "u/2.1.1").next?.number).toBe("2.2");
	});

	it("has no previous for the first section and no next for the last", () => {
		expect(neighbours(order, "u/1")).toEqual({
			previous: null,
			next: expect.objectContaining({ number: "1.1" }),
		});
		expect(neighbours(order, "u/3").next).toBeNull();
	});

	it("has neither for a section that is not in the order", () => {
		expect(neighbours(order, "u/9")).toEqual({ previous: null, next: null });
	});
});
