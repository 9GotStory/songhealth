// A scripted edit of several files (#681 retro; #248 and #455 retros): scripts/edit-files/plan.ts,
// which scripts/edit-files.ts feeds the files' texts. Every replacement of every file is checked
// before any file is written, so a text that is not found once leaves all of them as they were.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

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
				refusals: ["b.md: the file cannot be read", "a.md: pair 1: the text to find is empty"],
			},
		);
	});

	it("shows a long text to find by its first 60 characters, its line ends written out", () => {
		const long = `first line\n${"x".repeat(80)}`;
		assert.deepEqual(planEdits({ "a.md": "one\n" }, { "a.md": [[long, "1"]] }), {
			refusals: [
				`a.md: pair 1: found 0 times, not once: ${JSON.stringify(long.slice(0, 60))}…; the file lacks its line 1: "first line"`,
			],
		});
	});

	it("shows a text of 60 characters whole, and one of 61 cut after its 60th", () => {
		const sixty = "x".repeat(60);
		assert.deepEqual(
			planEdits({ "a.md": "one\n" }, { "a.md": [[sixty, "1"]], "b.md": [[`${sixty}y`, "1"]] }),
			{
				refusals: [
					`a.md: pair 1: found 0 times, not once: "${sixty}"`,
					"b.md: the file cannot be read",
				],
			},
		);
		assert.deepEqual(planEdits({ "a.md": "one\n" }, { "a.md": [[`${sixty}y`, "1"]] }), {
			refusals: [`a.md: pair 1: found 0 times, not once: "${sixty}"…`],
		});
	});

	it("says of a text of several lines that is not in the file which of its lines the file lacks", () => {
		assert.deepEqual(
			planEdits({ "a.md": "one\ntwo\nthree\n" }, { "a.md": [["one\ntwo\nfour\nfive", "1"]] }),
			{
				refusals: [
					'a.md: pair 1: found 0 times, not once: "one\\ntwo\\nfour\\nfive"; the file lacks its line 3: "four"',
				],
			},
		);
	});

	it("names the file's line that has the lacked line with other spacing", () => {
		assert.deepEqual(
			planEdits(
				{ "a.ts": "class A {\n\t\tasync wake() {\n\t\t\tgo();\n" },
				{ "a.ts": [["\t\t\tasync wake() {\n\t\t\t\tgo();", "1"]] },
			),
			{
				refusals: [
					'a.ts: pair 1: found 0 times, not once: "\\t\\t\\tasync wake() {\\n\\t\\t\\t\\tgo();"; the file lacks its line 1: "\\t\\t\\tasync wake() {"; line 2 of the file has it with other spacing or quotes: "\\t\\tasync wake() {"',
				],
			},
		);
	});

	it("names the file's line that has a text of one line with other quotes, as the formatter leaves them", () => {
		assert.deepEqual(
			planEdits(
				{ "a.ts": "open();\nexpect(1, 'no \"run\" is kept').toBe(0);\n" },
				{ "a.ts": [['expect(1, "no \\"run\\" is kept")', "1"]] },
			),
			{
				refusals: [
					'a.ts: pair 1: found 0 times, not once: "expect(1, \\"no \\\\\\"run\\\\\\" is kept\\")"; line 2 of the file has it with other spacing or quotes: "expect(1, \'no \\"run\\" is kept\').toBe(0);"',
				],
			},
		);
	});

	it("says so when the file has each line of the text, but not one after the other", () => {
		assert.deepEqual(planEdits({ "a.md": "one\nand\ntwo\n" }, { "a.md": [["one\ntwo", "1"]] }), {
			refusals: [
				'a.md: pair 1: found 0 times, not once: "one\\ntwo"; the file has each of its lines, but not one after the other',
			],
		});
	});

	it("says no more of a text found twice, and of a line no line of the file is near", () => {
		assert.deepEqual(
			planEdits(
				{ "a.md": "one\none\n" },
				{
					"a.md": [
						["one", "1"],
						["o n e !", "1"],
					],
				},
			),
			{
				refusals: [
					'a.md: pair 1: found 2 times, not once: "one"',
					'a.md: pair 2: found 0 times, not once: "o n e !"',
				],
			},
		);
	});

	it("refuses a pair that is not two texts: one text, a replacement that is not text, a third part", () => {
		assert.deepEqual(
			planEdits(
				{ "a.md": "one two\n" },
				{ "a.md": [["one"], ["one", null], ["one", "1", "2"], "one", ["two", "2"]] },
			),
			{
				refusals: [1, 2, 3, 4].map(
					(pair) => `a.md: pair ${pair}: a pair is two texts, the one to find and its replacement`,
				),
			},
		);
	});

	it("refuses a file whose pairs are not a list, and edits that are not an object of paths", () => {
		assert.deepEqual(planEdits({ "a.md": "one\n" }, { "a.md": "one" }), {
			refusals: ["a.md: its pairs are a list"],
		});
		for (const edits of [[["one", "1"]], "a.md", 5, null]) {
			assert.deepEqual(planEdits({ "a.md": "one\n" }, edits), {
				refusals: ["the edits are an object, each path to its pairs"],
			});
		}
	});

	it("refuses a file named twice in other spellings", () => {
		assert.deepEqual(
			planEdits(
				{ "a.md": "one two\n", "./a.md": "one two\n" },
				{ "a.md": [["one", "1"]], "./a.md": [["two", "2"]] },
			),
			{ refusals: ["./a.md: the same file as a.md"] },
		);
	});
});

describe("node scripts/edit-files.ts", () => {
	const COMMAND = fileURLToPath(new URL("../../scripts/edit-files.ts", import.meta.url));
	const folders: string[] = [];
	after(() => {
		for (const folder of folders) rmSync(folder, { recursive: true, force: true });
	});

	/** A folder with a.md and b.md, and what the command answers for `edits` there. */
	function run(edits: unknown, prepare: (folder: string) => void = () => {}, file = "edits.json") {
		const folder = mkdtempSync(join(tmpdir(), "songhealth-edit-files-"));
		folders.push(folder);
		writeFileSync(join(folder, "a.md"), "one\n");
		writeFileSync(join(folder, "b.md"), "two\n");
		writeFileSync(join(folder, "edits.json"), JSON.stringify(edits));
		prepare(folder);
		const { status, stdout, stderr } = spawnSync(process.execPath, [COMMAND, file], {
			cwd: folder,
			encoding: "utf8",
		});
		const text = (name: string) => readFileSync(join(folder, name), "utf8");
		return { status, stdout, stderr, a: text("a.md"), b: text("b.md") };
	}

	it("writes every file and prints each with its count of replacements", () => {
		assert.deepEqual(run({ "a.md": [["one", "1"]], "b.md": [["two", "2"]] }), {
			status: 0,
			stdout: "a.md: 1 replacements\nb.md: 1 replacements\n",
			stderr: "",
			a: "1\n",
			b: "2\n",
		});
	});

	it("writes no file when a later file's text is not found, names it and exits 1", () => {
		assert.deepEqual(run({ "a.md": [["one", "1"]], "b.md": [["three", "3"]] }), {
			status: 1,
			stdout: "",
			stderr: 'b.md: pair 1: found 0 times, not once: "three"\nnothing written\n',
			a: "one\n",
			b: "two\n",
		});
	});

	it("writes no file when a later file cannot be written, and names a file that is not there", () => {
		assert.deepEqual(
			run({ "a.md": [["one", "1"]], "b.md": [["two", "2"]] }, (folder) =>
				chmodSync(join(folder, "b.md"), 0o444),
			),
			{
				status: 1,
				stdout: "",
				stderr: "b.md: the file cannot be written\nnothing written\n",
				a: "one\n",
				b: "two\n",
			},
		);
		assert.deepEqual(run({ "a.md": [["one", "1"]], "c.md": [["two", "2"]] }), {
			status: 1,
			stdout: "",
			stderr: "c.md: the file cannot be read\nnothing written\n",
			a: "one\n",
			b: "two\n",
		});
	});

	it("reads the edits a module gives as its default export, as it reads JSON", () => {
		assert.deepEqual(
			run(
				{},
				(folder) =>
					writeFileSync(
						join(folder, "edits.mjs"),
						'export default { "a.md": [[`one`, `1\n\t2`]] };\n',
					),
				"edits.mjs",
			),
			{ status: 0, stdout: "a.md: 1 replacements\n", stderr: "", a: "1\n\t2\n", b: "two\n" },
		);
	});
});
