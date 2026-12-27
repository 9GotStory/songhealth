// What scripts/remove-synthetic.ts takes away and what it only names (#694 retro): an item is a
// stopped suite's own when its slug or file name starts with the suites' mark.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { sortLeft, type LeftItem } from "../../scripts/remove-synthetic/plan.ts";

const MARK = "songhealth-f002-synthetic";
const entry = (name: string, text = name): LeftItem => ({
	place: { kind: "entry", collection: "news", id: `id-${name}`, inTrash: false },
	name,
	text,
});

describe("the synthetic items a stopped suite left", () => {
	it("are those whose own name starts with the mark", () => {
		const own = entry(`${MARK}-news-1`);
		assert.deepEqual(sortLeft([own, entry("real-news")], MARK), { remove: [own], look: [] });
	});

	it("leave out an item that only holds the mark, and name it", () => {
		const borrowed = entry("demo-news-1", `{"title":"${MARK} borrowed"}`);
		assert.deepEqual(sortLeft([borrowed], MARK), { remove: [], look: [borrowed] });
	});

	it("leave out an item with the mark inside its name", () => {
		const inside = entry(`demo-${MARK}`);
		assert.deepEqual(sortLeft([inside], MARK), { remove: [], look: [inside] });
	});

	it("go before the pictures and terms they use", () => {
		const media: LeftItem = { place: { kind: "media", id: "m" }, name: `${MARK}.png`, text: MARK };
		const term: LeftItem = {
			place: { kind: "term", taxonomy: "news_type", slug: `${MARK}-t` },
			name: `${MARK}-t`,
			text: MARK,
		};
		const own = entry(`${MARK}-news-1`);
		assert.deepEqual(sortLeft([term, media, own], MARK).remove, [own, term, media]);
	});
});
