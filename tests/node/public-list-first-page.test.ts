// The first page of a list whose newest item stands in the hero's card, apart from the others: the
// News lists' (Feature 021 #698; spec #692 "News and Health News") and the Activities' (#701).

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { newestApart } from "../../src/lib/list-first-page.ts";

const firstPage = { page: 1, narrowed: false };

describe("the newest item of a list, apart from the others", () => {
	it("is the first of a first page that no Health Topic narrows, and the others follow it in order", () => {
		assert.deepEqual(newestApart(["c", "b", "a"], firstPage), { newest: "c", others: ["b", "a"] });
	});

	it("leaves no other when it is alone", () => {
		assert.deepEqual(newestApart(["a"], firstPage), { newest: "a", others: [] });
	});

	it("is none on a page with no item", () => {
		assert.deepEqual(newestApart([], firstPage), { newest: undefined, others: [] });
	});

	it("is none on a later page, and none on a narrowed list, where every item is with the others", () => {
		for (const place of [
			{ page: 2, narrowed: false },
			{ page: 1, narrowed: true },
			{ page: 2, narrowed: true },
		]) {
			assert.deepEqual(
				newestApart(["b", "a"], place),
				{ newest: undefined, others: ["b", "a"] },
				JSON.stringify(place),
			);
		}
	});
});
