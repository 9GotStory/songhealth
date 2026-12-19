// What scripts/secret-scan.ts decides without running anything (#617;
// scripts/secret-scan/plan.ts): the pinned Gitleaks, the repository's exceptions and the commits
// CI reads.

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { describe, it } from "node:test";

import {
	checksumRefusal,
	ciRange,
	exceptionsOf,
	GITLEAKS,
	isExcepted,
	versionRefusal,
} from "../../scripts/secret-scan/plan.ts";

const SHA = "a".repeat(40);
const OTHER = "b".repeat(40);
const APPROVED = "# Approved: Product Owner, #617 comment 7844977934.";

describe("the pinned Gitleaks", () => {
	it("passes the pinned version as Gitleaks prints it, with or without a v", () => {
		assert.equal(versionRefusal(`${GITLEAKS.version}\n`), undefined);
		assert.equal(versionRefusal(`v${GITLEAKS.version}`), undefined);
	});

	it("refuses another version, naming both and where the pin is", () => {
		assert.equal(
			versionRefusal("8.31.0\n"),
			`gitleaks 8.31.0 is not the pinned ${GITLEAKS.version} (scripts/secret-scan/plan.ts)`,
		);
		assert.match(versionRefusal("") ?? "", /^gitleaks printed no version /);
	});

	it("passes the release whose SHA-256 is the pinned one, in either case", () => {
		assert.equal(checksumRefusal(GITLEAKS.sha256), undefined);
		assert.equal(checksumRefusal(GITLEAKS.sha256.toUpperCase()), undefined);
	});

	it("refuses a download whose SHA-256 differs, naming both", () => {
		const other = "0".repeat(64);
		assert.equal(
			checksumRefusal(other),
			`${GITLEAKS.asset} has SHA-256 ${other}, not the pinned ${GITLEAKS.sha256}: refused`,
		);
	});
});

describe("the exceptions file", () => {
	it("reads each fingerprint of a group that names its reason and the approval", () => {
		const text = [
			"# Gitleaks exceptions.",
			"",
			"# Reason: a word of prose.",
			APPROVED,
			`${SHA}:docs/a.md:generic-api-key:548`,
			"docs/b.md:generic-api-key:12",
			"",
		].join("\n");
		const { fingerprints, problems } = exceptionsOf(text);
		assert.deepEqual(problems, []);
		assert.deepEqual(
			[...fingerprints],
			[`${SHA}:docs/a.md:generic-api-key:548`, "docs/b.md:generic-api-key:12"],
		);
	});

	it("names each line whose group lacks its reason or the approval, by its number", () => {
		const text = [
			"# Reason: a word of prose.",
			"docs/a.md:generic-api-key:1",
			"",
			APPROVED,
			"docs/b.md:generic-api-key:2",
			"",
			"# Reason:",
			"# Approved: someone.",
			"docs/c.md:generic-api-key:3",
		].join("\n");
		assert.deepEqual(exceptionsOf(text).problems, [
			'line 2: its group has no "# Approved: Product Owner, #<issue> comment <id>" line',
			'line 5: its group has no "# Reason: <why>" line',
			'line 9: its group has no "# Reason: <why>" line',
			'line 9: its group has no "# Approved: Product Owner, #<issue> comment <id>" line',
		]);
	});

	it("names a line that is not a fingerprint, and reads no exception from it", () => {
		const lines = ["docs/*.md", "docs/a.md:rule:x", "docs/a:b.md:rule:1"];
		const text = ["# Reason: a word.", APPROVED, ...lines].join("\n");
		const { fingerprints, problems } = exceptionsOf(text);
		const problem = "not a fingerprint (<commit>:<file>:<rule>:<line> or <file>:<rule>:<line>)";
		assert.deepEqual(
			problems,
			[3, 4, 5].map((line) => `line ${line}: ${problem}`),
		);
		assert.equal(fingerprints.size, 0);
	});

	it("holds no exception when the file is empty", () => {
		assert.deepEqual(exceptionsOf(""), { fingerprints: new Set(), problems: [] });
	});

	it("is, in the repository, one whose every exception names its reason and approval", async () => {
		let text;
		try {
			text = await readFile(new URL("../../.gitleaksignore", import.meta.url), "utf8");
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
			throw error;
		}
		const { fingerprints, problems } = exceptionsOf(text);
		assert.deepEqual(problems, []);
		assert.ok(fingerprints.size > 0, "the file holds no exception");
	});
});

describe("whether an exception covers a finding", () => {
	const finding = { file: "docs/a.md", rule: "generic-api-key", line: 3 };

	it("does by the file, rule and line alone, in any commit or in the staged changes", () => {
		const fingerprints = new Set(["docs/a.md:generic-api-key:3"]);
		assert.equal(isExcepted(fingerprints, finding), true);
		assert.equal(isExcepted(fingerprints, { ...finding, commit: SHA }), true);
	});

	it("does by a commit's fingerprint in that commit only", () => {
		const fingerprints = new Set([`${SHA}:docs/a.md:generic-api-key:3`]);
		assert.equal(isExcepted(fingerprints, { ...finding, commit: SHA }), true);
		assert.equal(isExcepted(fingerprints, { ...finding, commit: OTHER }), false);
		assert.equal(isExcepted(fingerprints, finding), false);
	});

	it("does not on another line, rule or file", () => {
		const fingerprints = new Set(["docs/a.md:generic-api-key:3"]);
		assert.equal(isExcepted(fingerprints, { ...finding, line: 4 }), false);
		assert.equal(isExcepted(fingerprints, { ...finding, rule: "github-pat" }), false);
		assert.equal(isExcepted(fingerprints, { ...finding, file: "docs/b.md" }), false);
	});
});

describe("the commits CI reads", () => {
	it("are a pull request's own, from its base to its head, not only the last", () => {
		const event = { pull_request: { base: { sha: SHA }, head: { sha: OTHER } } };
		assert.equal(ciRange("pull_request", event), `${SHA}..${OTHER}`);
	});

	it("are a push's new commits, or a new branch's commits beside main", () => {
		assert.equal(ciRange("push", { before: SHA, after: OTHER }), `${SHA}..${OTHER}`);
		const created = { before: "0".repeat(40), after: OTHER };
		assert.equal(ciRange("push", created), `origin/main..${OTHER}`);
	});

	it("are none for another event or a payload without commits", () => {
		assert.deepEqual(ciRange("schedule", {}), { error: "no commits to read for a schedule event" });
		assert.deepEqual(ciRange("push", { before: SHA, after: "main" }), {
			error: "the push event names no commit to read",
		});
		assert.deepEqual(ciRange("pull_request", { pull_request: {} }), {
			error: "the pull_request event names no commit to read",
		});
	});
});
