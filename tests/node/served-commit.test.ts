// What a browser run says of the commit it ran against (#552 retro).
//
// The suites come from the workspace and the pages from the commit the development runtime serves.
// tests/browser/served-commit-reporter.ts prints both, so a run against an older commit is not read
// as the change's. These cases give its words.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { servedCommitLine } from "../browser/served-commit-reporter.ts";

const SERVED = "a74276a00000000000000000000000000000000f";

describe("the served commit of a browser run", () => {
	it("names the commit when the workspace's source is the one it serves", () => {
		assert.equal(
			servedCommitLine(SERVED, []),
			"served commit: a74276a, with the workspace's source",
		);
	});

	it("names each source file this run did not test as the workspace has it", () => {
		assert.equal(
			servedCommitLine(SERVED, ["src/scripts/lightbox-view.ts", "package-lock.json"]),
			"served commit: a74276a, WITHOUT the workspace's version of 2 files: " +
				"src/scripts/lightbox-view.ts, package-lock.json",
		);
		assert.match(servedCommitLine(SERVED, ["src/a.ts"]), /version of 1 file: src\/a\.ts$/);
	});

	it("names the first five of a long list and counts the rest", () => {
		const files = Array.from({ length: 8 }, (_, index) => `src/${index + 1}.ts`);
		assert.match(
			servedCommitLine(SERVED, files),
			/version of 8 files: src\/1\.ts, src\/2\.ts, src\/3\.ts, src\/4\.ts, src\/5\.ts and 3 more$/,
		);
	});

	it("says so when the commit cannot be read or compared", () => {
		assert.equal(servedCommitLine(undefined, undefined), "served commit: unknown");
		assert.equal(
			servedCommitLine(SERVED, undefined),
			"served commit: a74276a, not compared with the workspace",
		);
	});
});
