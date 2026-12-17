// How scripts/leak-check.ts reads Gitleaks' answer (#527; scripts/leak-check/plan.ts).

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { inputOf, linesOf, placesOf, ruleCount, sharesId } from "../../scripts/leak-check/plan.ts";

describe("the rules a configuration holds", () => {
	it("counts each [[rules]] line, and no comment or other table", () => {
		assert.equal(ruleCount(`[[rules]]\nid = "a"\n\n  [[rules]]\nid = "b"\n`), 2);
		assert.equal(ruleCount(`# [[rules]]\n[[rule]]\n[[rules.allowlists]]\n`), 0);
		assert.equal(ruleCount(""), 0);
	});

	it("share an id when one is written twice, in either quotes", () => {
		assert.equal(sharesId(`[[rules]]\nid = "a"\n[[rules]]\n  id='a'\n`), true);
		assert.equal(sharesId(`[[rules]]\nid = "a"\n[[rules]]\nid = "b"\n# id = "a"\n`), false);
	});
});

describe("the place of a finding", () => {
	const documents = [
		{ file: "a.md", text: "one\ntwo\n" },
		{ file: "empty.md", text: "" },
		{ file: "b.md", text: "one\ntwo" },
	];

	it("is the line in its own document", () => {
		const lines = inputOf(documents).split("\n");
		assert.deepEqual(lines, ["", "one", "two", "", "", "one", "two"]);
		assert.deepEqual(placesOf(documents, [2, 3, 6, 7]), [
			{ file: "a.md", line: 1 },
			{ file: "a.md", line: 2 },
			{ file: "b.md", line: 1 },
			{ file: "b.md", line: 2 },
		]);
	});

	it("is never lost, for a match that starts at the line break before the first document", () => {
		assert.deepEqual(placesOf(documents, [1]), [{ file: "a.md", line: 1 }]);
	});
});

describe("the lines that name what was found", () => {
	const names = ["docs/plain.md", "docs/zebrafjord.md"];

	it("gives a file and its line, once", () => {
		const place = { file: "docs/plain.md", line: 3 };
		assert.deepEqual(linesOf([place, place], names, [], "git ls-files"), [
			"docs/plain.md:3: a private name",
		]);
	});

	it("gives a file whose name holds a term by its line in the list of names", () => {
		const place = { file: "docs/zebrafjord.md", line: 3 };
		assert.deepEqual(linesOf([place], names, [2], "git ls-files"), [
			"the file on line 2 of `git ls-files`, its name: a private name",
			"the file on line 2 of `git ls-files`:3: a private name",
		]);
	});
});
