// The times an evidence log states for its run files (#682 retro; #368 and #461 retros):
// scripts/log-times/plan.ts, which scripts/log-times.ts feeds the log's text and each file's time.
// A time written from memory differs from its file's, and the command says so before a pull
// request cites it.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { loggedTimes, wrongTimes } from "../../scripts/log-times/plan.ts";

const T = "2026-12-25T06:16:09Z";

/** The files `loggedTimes` reads from one line that holds `T` and then `after`. */
const filesAfter = (after: string) => loggedTimes(`- ${T}${after}`).times.map(({ file }) => file);

describe("loggedTimes", () => {
	it("reads each time that a file follows, with its line, two on one line too", () => {
		const log = [
			"# Evidence log",
			"- 2026-12-25T04:58:27Z probe-table.txt, 2026-12-25T04:58:59Z probe-table-2.txt (runtime at 6dd680d)",
			"- 2026-12-25T07:38:22Z round-2/browser.txt: the full suite, exit 0",
		].join("\n");

		assert.deepEqual(loggedTimes(log), {
			times: [
				{ line: 2, time: "2026-12-25T04:58:27Z", file: "probe-table.txt" },
				{ line: 2, time: "2026-12-25T04:58:59Z", file: "probe-table-2.txt" },
				{ line: 3, time: "2026-12-25T07:38:22Z", file: "round-2/browser.txt" },
			],
			unjudged: [],
		});
	});

	it("names a time that no file follows as unjudged, with its line, and reads no file from it", () => {
		const log = [
			"- 2026-12-25T05:22:34Z node, as written: the test alone -> red-node-load.txt",
			"- started 2026-12-25T07:01:06Z, ended 2026-12-25T07:38:51Z",
			"- 2026-12-25T06:16:09Z mutants-6.txt: 147 of 147 caught",
		].join("\n");

		assert.deepEqual(loggedTimes(log), {
			times: [{ line: 3, time: "2026-12-25T06:16:09Z", file: "mutants-6.txt" }],
			unjudged: [
				{ line: 1, time: "2026-12-25T05:22:34Z" },
				{ line: 2, time: "2026-12-25T07:01:06Z" },
				{ line: 2, time: "2026-12-25T07:38:51Z" },
			],
		});
	});

	it("reads the second of two times in a row with its file, and names the first as unjudged", () => {
		assert.deepEqual(loggedTimes(`2026-12-25T06:00:00Z ${T} b.txt`), {
			times: [{ line: 1, time: T, file: "b.txt" }],
			unjudged: [{ line: 1, time: "2026-12-25T06:00:00Z" }],
		});
	});

	it("takes a day without its time, and a time without its Z, for no time", () => {
		assert.deepEqual(loggedTimes("2026-12-25 runs.txt and 2026-12-25T06:16:09 runs.txt"), {
			times: [],
			unjudged: [],
		});
	});

	for (const [closer, after] of [
		["the line's end", " a.txt"],
		["a space", " a.txt at 6dd680d"],
		["a comma", " a.txt, then"],
		["a colon", " a.txt: 3 passed"],
		["a semicolon", " a.txt; exit 0"],
		["a closing round bracket", " a.txt) and on"],
		["a backtick, after one before it,", " `a.txt`: 3 passed"],
	] as const) {
		it(`reads a file that ${closer} closes`, () => {
			assert.deepEqual(filesAfter(after), ["a.txt"]);
		});
	}

	for (const [what, after] of [
		["a file that a full stop closes", " a.txt. Then"],
		["a file that a square bracket closes", " a.txt] and on"],
		["a file that a letter runs on from", " a.txt-old"],
		["a file with no space before it", "a.txt"],
		["a file after two spaces", "  a.txt"],
		["a file after a tab", "\ta.txt"],
		["a file with a backtick on one side alone", " `a.txt"],
		["a file with a backtick after it alone", " a.txt`"],
		["a file in round brackets", " (a.txt)"],
		["a file further along the line", " node -> a.txt"],
		["a name with an extension in capitals", " a.PNG"],
		["a name that is an extension alone", " .txt"],
		["a word without an extension", " runs"],
	] as const) {
		it(`reads no file from ${what}`, () => {
			assert.deepEqual(loggedTimes(`- ${T}${after}`), {
				times: [],
				unjudged: [{ line: 1, time: T }],
			});
		});
	}

	it("reads a file in a folder, one with two dots in its name, and an extension with a digit", () => {
		assert.deepEqual(
			[" round-2/browser.txt", " probe.v2.txt", " shots/after_1440.mp4"].flatMap(filesAfter),
			["round-2/browser.txt", "probe.v2.txt", "shots/after_1440.mp4"],
		);
	});
});

describe("wrongTimes", () => {
	const logged = [
		{ line: 2, time: "2026-12-25T06:18:59Z", file: "promote-3.txt" },
		{ line: 3, time: "2026-12-25T06:25:42Z", file: "residue-3.txt" },
		{ line: 5, time: "2026-12-25T06:30:00Z", file: "gone.txt" },
	];

	it("names a time that is not its file's, with both, and a file that is not there", () => {
		assert.deepEqual(
			wrongTimes(logged, {
				"promote-3.txt": "2026-12-25T06:19:01Z",
				"residue-3.txt": "2026-12-25T06:25:42Z",
				"gone.txt": null,
			}),
			[
				"line 2: promote-3.txt is of 2026-12-25T06:19:01Z, and the log says 2026-12-25T06:18:59Z",
				"line 5: gone.txt is not beside the log, in its runs folder or in the clone",
			],
		);
	});

	it("names nothing when every time is its file's", () => {
		assert.deepEqual(
			wrongTimes(logged.slice(1, 2), { "residue-3.txt": "2026-12-25T06:25:42Z" }),
			[],
		);
	});

	it("takes a file it was given no time for as not there", () => {
		assert.deepEqual(wrongTimes(logged.slice(1, 2), {}), [
			"line 3: residue-3.txt is not beside the log, in its runs folder or in the clone",
		]);
	});
});
