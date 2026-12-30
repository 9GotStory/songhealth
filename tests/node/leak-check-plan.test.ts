// What scripts/leak-check.ts gives Gitleaks to read, and where its findings stand (#527;
// scripts/leak-check/plan.ts).

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
	addedLines,
	commitNames,
	inputOf,
	linesOf,
	pieceAt,
	piecesOf,
	ruleCount,
	sharesId,
} from "../../scripts/leak-check/plan.ts";

describe("the rules a configuration holds", () => {
	it("counts each [[rules]] line, and no comment or other table", () => {
		assert.equal(ruleCount(`[[rules]]\nid = "a"\n\n  [[rules]]\nid = "b"\n`), 2);
		assert.equal(ruleCount(`# [[rules]]\n[[rule]]\n[[rules.allowlists]]\n`), 0);
		assert.equal(ruleCount(""), 0);
	});

	it("share an id when one is written twice, in either quotes", () => {
		assert.equal(sharesId(`[[rules]]\nid = "a"\n[[rules]]\n  id='a'\n`), true);
		assert.equal(sharesId(`[[rules]]\n"id" = "a"\n[[rules]]\nid = "a"\n`), true);
		assert.equal(sharesId(`[[rules]]\nid = "a"\n[[rules]]\nid = "b"\n# id = "a"\n`), false);
	});
});

describe("the lines a file gains", () => {
	it("are numbered as the new file holds them, also one that looks like a diff", () => {
		const diff = [
			"diff --git a/x.md b/x.md",
			"index 1111111..2222222 100644",
			"--- a/x.md",
			"+++ b/x.md",
			"@@ -2 +2,2 @@ One.",
			"--- an old rule",
			"+++ a new rule",
			"+@@ -1 +1 @@",
			"@@ -9,2 +11,0 @@",
			"-gone",
			"-gone too",
			"@@ -20,0 +21 @@",
			"+last",
			"\\ No newline at end of file",
			"",
		].join("\n");
		assert.deepEqual(addedLines("x.md", diff), [
			{ file: "x.md", line: 2, text: "++ a new rule" },
			{ file: "x.md", line: 3, text: "@@ -1 +1 @@" },
			{ file: "x.md", line: 21, text: "last" },
		]);
	});

	it("are those of both parts when a file becomes a link", () => {
		const diff = [
			"diff --git a/x b/x",
			"deleted file mode 100644",
			"--- a/x",
			"+++ /dev/null",
			"@@ -1 +0,0 @@",
			"-text",
			"diff --git a/x b/x",
			"new file mode 120000",
			"--- /dev/null",
			"+++ b/x",
			"@@ -0,0 +1 @@",
			"+target",
		].join("\n");
		assert.deepEqual(addedLines("x", diff), [{ file: "x", line: 1, text: "target" }]);
	});

	it("are, in a merge's combined diff, those the merge adds to every parent (#617)", () => {
		const diff = [
			"diff --cc f",
			"index 7d2e724,2b1936b..eed457c",
			"--- a/f",
			"+++ b/f",
			"@@@ -3,2 -2,2 +3,4 @@@",
			"--b",
			" +side",
			"++EVIL",
			"+ main",
			"++@@@ -1 -1 +1 @@@",
			"\\ No newline at end of file",
			"",
		].join("\n");
		assert.deepEqual(addedLines("f", diff), [
			{ file: "f", line: 4, text: "EVIL" },
			{ file: "f", line: 6, text: "@@@ -1 -1 +1 @@@" },
		]);
	});

	it("are those after a line without its newline, inside one hunk", () => {
		const diff = ["@@ -1 +1 @@", "-old", "\\ No newline at end of file", "+new"].join("\n");
		assert.deepEqual(addedLines("x", diff), [{ file: "x", line: 1, text: "new" }]);
	});

	it("are none in an empty diff", () => {
		assert.deepEqual(addedLines("x", ""), []);
	});
});

describe("the commits a text names (#708 retro)", () => {
	it("are its words of 7 to 40 hex digits, alone, in a range, in a link and in an address", () => {
		const full = "4dfbaf84efd356a08afeff5931181ca61b5c7cdd";
		for (const [text, names] of [
			["fixed in `1d607ce5`.", ["1d607ce5"]],
			["d9b255e6..c688113f", ["d9b255e6", "c688113f"]],
			[`[a picture](https://github.com/o/r/blob/${full}/a.png?raw=true)`, [full]],
			["1d607ce5 and 1d607ce5", ["1d607ce5"]],
		] as const)
			assert.deepEqual(commitNames(text), names, text);
	});

	it("are no comment's number, word, colour, digest or part of an id", () => {
		for (const text of [
			"comment 8222829012",
			"the defaced facade",
			"#dce7e2 and #dce7e2ff",
			"sha256:4cfccf41",
			`sha256:${"4cfccf41".repeat(8)}`,
			"ce962815-bfb3-49b6-9630-03cc50f896d5",
			"session_015e",
			"1d607c",
		])
			assert.deepEqual(commitNames(text), [], text);
	});
});

describe("what Gitleaks reads", () => {
	const pieces = [...linesOf("a.md", "one\n\nthree"), ...linesOf("b.md", "one")];

	it("has a blank line before each line, which a finding's line leads back to", () => {
		const input = inputOf(pieces).split("\n");
		assert.deepEqual(input.with(0, input[0].trim()), [
			...["", "", "one"],
			...["", "", "", "three"],
			...["", "one"],
		]);
		assert.deepEqual(
			[3, 7, 9].map((line) => {
				const { file, line: own, text } = pieceAt(pieces, line);
				return [file, own, text === input[line - 1]];
			}),
			[
				["a.md", 1, true],
				["a.md", 3, true],
				["b.md", 1, true],
			],
		);
	});

	it("leads a finding on a blank line to a line of the files too", () => {
		for (const line of [1, 2, 4, 8]) assert.ok(pieceAt(pieces, line), String(line));
	});

	it("is a long line in pieces that overlap, under its own number", () => {
		const name = "zebrafjord";
		for (const at of [0, 3795, 3995, 4000, 7795, 7990]) {
			const text = `${"p".repeat(at)}${name}${"q".repeat(8000 - at - name.length)}`;
			const cut = piecesOf([{ file: "a", line: 7, text }]);
			assert.ok(
				cut.every((piece) => piece.text.length <= 4000 && piece.line === 7),
				String(at),
			);
			assert.ok(
				cut.some((piece) => piece.text.includes(name)),
				String(at),
			);
		}
		assert.equal(piecesOf([{ file: "a", line: 1, text: "p".repeat(4000) }]).length, 1);
		assert.equal(piecesOf([{ file: "a", line: 1, text: "" }]).length, 1);
	});
});
