// A scripted edit of several files (#681 retro; #248 and #455 retros): scripts/edit-files/plan.ts,
// which scripts/edit-files.ts feeds the files' texts. Every replacement of every file is checked
// before any file is written, so a text that is not found once leaves all of them as they were.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { planEdits } from "../../scripts/edit-files/plan.ts";

describe("planEdits", () => {
	it("replaces each text in its file, a later pair reading what an earlier one wrote", () => {
		assert.deepEqual(
			planEdits(
				{ "a.md": "one two three\n", "b.ts": "const x = 1;\n" },
				{
					"a.md": [
						["two", "2"],
						["one 2", "1 2"],
					],
					"b.ts": [["x = 1", "x = 2"]],
				},
			),
			{ texts: { "a.md": "1 2 three\n", "b.ts": "const x = 2;\n" } },
		);
	});

	it("writes a replacement as it is given, its $& and $1 too", () => {
		assert.deepEqual(planEdits({ "a.sh": "echo one\n" }, { "a.sh": [["one", "$& $1 $$"]] }), {
			texts: { "a.sh": "echo $& $1 $$\n" },
		});
	});

	it("gives back only the files it was asked to edit", () => {
		assert.deepEqual(planEdits({ "a.md": "one\n", "b.ts": "two\n" }, { "a.md": [["one", "1"]] }), {
			texts: { "a.md": "1\n" },
		});
	});

	it("refuses a text that is not in the file, and one that is there twice, naming the file and the pair", () => {
		assert.deepEqual(
			planEdits(
				{ "a.md": "one two two\n" },
				{
					"a.md": [
						["four", "4"],
						["two", "2"],
					],
				},
			),
			{
				refusals: [
					'a.md: pair 1: found 0 times, not once: "four"',
					'a.md: pair 2: found 2 times, not once: "two"',
				],
			},
		);
	});

	it("refuses the whole edit when one file's pair fails, with every failure of every file", () => {
		assert.deepEqual(
			planEdits(
				{ "a.md": "one\n", "b.ts": "two\n", "c.sh": "three\n" },
				{ "a.md": [["one", "1"]], "b.ts": [["2", "two"]], "c.sh": [["3", "three"]] },
			),
			{
				refusals: [
					'b.ts: pair 1: found 0 times, not once: "2"',
					'c.sh: pair 1: found 0 times, not once: "3"',
				],
			},
		);
	});

	it("goes on with a file's later pairs after one fails, reading the text as the pairs before left it", () => {
		assert.deepEqual(
			planEdits(
				{ "a.md": "one two\n" },
				{
					"a.md": [
						["one", "two"],
						["nine", "9"],
						["two", "2"],
					],
				},
			),
			{
				refusals: [
					'a.md: pair 2: found 0 times, not once: "nine"',
					'a.md: pair 3: found 2 times, not once: "two"',
				],
			},
		);
	});

	it("refuses a file it was given no text for, and an empty text to find", () => {
		assert.deepEqual(
			planEdits({ "a.md": "one\n" }, { "b.md": [["one", "1"]], "a.md": [["", "1"]] }),
			{
				refusals: ["b.md: no such file", "a.md: pair 1: the text to find is empty"],
			},
		);
	});

	it("shows a long text to find by its first 60 characters, its line ends written out", () => {
		const long = `first line\n${"x".repeat(80)}`;
		assert.deepEqual(planEdits({ "a.md": "one\n" }, { "a.md": [[long, "1"]] }), {
			refusals: [`a.md: pair 1: found 0 times, not once: ${JSON.stringify(long.slice(0, 60))}…`],
		});
	});
});
