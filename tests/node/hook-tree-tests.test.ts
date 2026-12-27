// The commit hook's fixed list of node tests (#694 retro). A test that reads the site's source or
// the documents can fail on any commit that touches them, so it belongs in .githooks/pre-commit;
// four were left out and failed later (#371, #394, #617, #694 retros). This one reads each node
// test's own code for such a read: `git ls-files` or `git grep`, publicSources
// (public-sources.helpers.ts), or a path to the repository's root, src/ or docs/.

import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { describe, it } from "node:test";

import { blank } from "./public-sources.helpers.ts";

const TESTS = new URL("./", import.meta.url);
const HOOK = readFileSync(new URL("../../.githooks/pre-commit", import.meta.url), "utf8");

const COMMENTS_AND_IMPORT_PATHS = /\/\*[\s\S]*?\*\/|^[ \t]*\/\/.*$|\bfrom "[^"]*"/gm;
const FILE_READ = /\b(?:readFile|readdir)(?:Sync)?\(/;
const TREE_PATH = /["'`](?:\.\.\/){2}(?:src\/|docs\/|\$\{|["'`])/;

function readsTheTree(source: string): boolean {
	const code = blank(source, COMMENTS_AND_IMPORT_PATHS);
	return (
		/"ls-files"|git\(\["grep"/.test(code) ||
		code.includes("publicSources(") ||
		(FILE_READ.test(code) && TREE_PATH.test(code))
	);
}

const readers = readdirSync(TESTS)
	.filter((name) => name.endsWith(".test.ts"))
	.filter((name) => readsTheTree(readFileSync(new URL(name, TESTS), "utf8")));

describe("the commit hook's node tests", () => {
	it("are found by what they read", () => {
		for (const known of ["public-icons.test.ts", "design-history.test.ts", "removed-names.test.ts"])
			assert.ok(readers.includes(known), `${known} reads the tree and was not found`);
		assert.ok(!readers.includes("log-times.test.ts"), "log-times.test.ts reads no tree");
	});

	it("hold each test that reads the source or the documents", () => {
		const missing = readers.filter((name) => !HOOK.includes(`tests/node/${name}`));
		assert.deepEqual(missing, [], "add each to .githooks/pre-commit's list of node tests");
	});
});
