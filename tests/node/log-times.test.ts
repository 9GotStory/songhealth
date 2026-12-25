// The times an evidence log states for its run files (#682 retro; #368 and #461 retros):
// scripts/log-times/plan.ts, which scripts/log-times.ts feeds the log's text and each file's time.
// A time written from memory differs from its file's, and the command says so before a pull
// request cites it.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { loggedTimes, wrongTimes } from "../../scripts/log-times/plan.ts";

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
			withoutFile: 0,
		});
	});

	it("counts a time that no file follows, and reads none from it", () => {
		const log = [
			"- 2026-12-25T05:22:34Z node, as written: the test alone -> red-node-load.txt",
			"- started 2026-12-25T07:01:06Z, ended 2026-12-25T07:38:51Z, round exit 0",
			"- 2026-12-25T06:16:09Z mutants-6.txt: 147 of 147 caught",
		].join("\n");

		assert.deepEqual(loggedTimes(log), {
			times: [{ line: 3, time: "2026-12-25T06:16:09Z", file: "mutants-6.txt" }],
			withoutFile: 3,
		});
	});

	it("takes a day without its time, and a time without its Z, for no time", () => {
		assert.deepEqual(loggedTimes("2026-12-25 runs.txt and 2026-12-25T06:16:09 runs.txt"), {
			times: [],
			withoutFile: 0,
		});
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
				"line 5: gone.txt is not beside the log or in its runs folder",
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
			"line 3: residue-3.txt is not beside the log or in its runs folder",
		]);
	});
});
