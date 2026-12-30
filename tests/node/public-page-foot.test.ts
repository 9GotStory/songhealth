// What a page of one item shows of its list at its foot (Feature 021 #699; spec #692 "New rules"
// 4): the first of the list, in the list's order, without the page's own item: four for a News
// page's "ข่าวล่าสุด" and for an Activity's "กิจกรรมล่าสุด" (#701), three for a Health Report's
// "รายงานสุขภาพอื่น" (#708), and two for a Health Content page's "ความรู้สุขภาพอื่น" (#700).

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { othersAtFoot } from "../../src/lib/page-foot.ts";

/** A list's entries, by their database ids, in the list's order. */
const listOf = (...ids: string[]) => ids.map((id) => ({ data: { id } }));
const idsOf = (entries: { data: { id: string } }[]) => entries.map(({ data }) => data.id);

describe("the items at a page's foot", () => {
	it("are the first four of the list, in its order, when the page's own item is older", () => {
		assert.deepEqual(idsOf(othersAtFoot(listOf("e", "d", "c", "b", "a"), "z", 4)), [
			"e",
			"d",
			"c",
			"b",
		]);
	});

	it("leave out the page's own item wherever it stands among them, and the next one takes its place", () => {
		for (const [own, expected] of [
			["e", ["d", "c", "b", "a"]],
			["c", ["e", "d", "b", "a"]],
			["b", ["e", "d", "c", "a"]],
			["a", ["e", "d", "c", "b"]],
		] as const) {
			assert.deepEqual(
				idsOf(othersAtFoot(listOf("e", "d", "c", "b", "a"), own, 4)),
				expected,
				`the page's own item is ${own}`,
			);
		}
	});

	it("are two for a page that shows two, without the page's own item, the third taking its place", () => {
		for (const [own, expected] of [
			["z", ["c", "b"]],
			["c", ["b", "a"]],
			["b", ["c", "a"]],
			["a", ["c", "b"]],
		] as const) {
			assert.deepEqual(
				idsOf(othersAtFoot(listOf("c", "b", "a"), own, 2)),
				expected,
				`the page's own item is ${own}`,
			);
		}
		assert.deepEqual(idsOf(othersAtFoot(listOf("b", "a"), "b", 2)), ["a"]);
		assert.deepEqual(othersAtFoot(listOf("a"), "a", 2), []);
	});

	it("are three for a page that shows three, without the page's own item, the fourth taking its place", () => {
		for (const [own, expected] of [
			["z", ["d", "c", "b"]],
			["d", ["c", "b", "a"]],
			["c", ["d", "b", "a"]],
			["b", ["d", "c", "a"]],
			["a", ["d", "c", "b"]],
		] as const) {
			assert.deepEqual(
				idsOf(othersAtFoot(listOf("d", "c", "b", "a"), own, 3)),
				expected,
				`the page's own item is ${own}`,
			);
		}
		assert.deepEqual(idsOf(othersAtFoot(listOf("c", "b", "a"), "b", 3)), ["c", "a"]);
		assert.deepEqual(idsOf(othersAtFoot(listOf("b", "a"), "b", 3)), ["a"]);
		assert.deepEqual(othersAtFoot(listOf("a"), "a", 3), []);
	});

	it("are as many as there are when the list holds fewer", () => {
		assert.deepEqual(idsOf(othersAtFoot(listOf("c", "b", "a"), "b", 4)), ["c", "a"]);
	});

	it("are none when the list holds nothing, or the page's own item alone", () => {
		assert.deepEqual(othersAtFoot([], "a", 4), []);
		assert.deepEqual(othersAtFoot(listOf("a"), "a", 4), []);
	});
});
