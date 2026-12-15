// The browser cases a change edits (#418 retro): scripts/changed-tests/plan.ts, which
// scripts/changed-tests.ts feeds `git diff -U0`'s text and the text of the browser suites and their
// helpers.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { changedTests, hunksOf, testSpans } from "../../scripts/changed-tests/plan.ts";

const SPEC = [
	'import { test } from "./public.helpers";', // 1
	"", // 2
	'test("the first case", async ({ page }) => {', // 3
	"\tawait page.goto('/');", // 4
	"});", // 5
	"", // 6
	"function helper() {", // 7
	"\treturn 1;", // 8
	"}", // 9
	"", // 10
	'test.describe("a group", () => {', // 11
	'\ttest("the second case", async () => {', // 12
	"\t\texpect(helper()).toBe(1);", // 13
	"\t});", // 14
	"", // 15
	'\ttest.skip("a skipped case", async () => {});', // 16
	"});", // 17
].join("\n");

describe("hunksOf", () => {
	it("reads each hunk's lines on the new side, a deletion as the line it follows", () => {
		const diff = [
			"diff --git a/tests/browser/a.spec.ts b/tests/browser/a.spec.ts",
			"--- a/tests/browser/a.spec.ts",
			"+++ b/tests/browser/a.spec.ts",
			"@@ -4 +4 @@ test(",
			"@@ -10,2 +12,3 @@",
			"@@ -20,3 +22,0 @@",
			"diff --git a/tests/browser/gone.spec.ts b/tests/browser/gone.spec.ts",
			"--- a/tests/browser/gone.spec.ts",
			"+++ /dev/null",
			"@@ -1,9 +0,0 @@",
		].join("\n");
		assert.deepEqual(hunksOf(diff), [
			{ path: "tests/browser/a.spec.ts", from: 4, to: 4 },
			{ path: "tests/browser/a.spec.ts", from: 12, to: 14 },
			{ path: "tests/browser/a.spec.ts", from: 22, to: 22 },
		]);
	});

	it("marks a hunk that takes away code, not one that takes away comments and blank lines", () => {
		const diff = [
			"--- a/tests/browser/a.spec.ts",
			"+++ b/tests/browser/a.spec.ts",
			"@@ -4,2 +4 @@",
			"-\t// the old words",
			"-",
			"+\t// the new words",
			"@@ -9 +8,0 @@",
			"-\tawait read(page);",
		].join("\n");
		assert.deepEqual(hunksOf(diff), [
			{ path: "tests/browser/a.spec.ts", from: 4, to: 4 },
			{ path: "tests/browser/a.spec.ts", from: 8, to: 8, removes: true },
		]);
	});
});

describe("testSpans", () => {
	it("spans each case from its test( line to the }); at its indent, inside a describe too", () => {
		assert.deepEqual(testSpans(SPEC), [
			{ line: 3, end: 5 },
			{ line: 12, end: 14 },
			{ line: 16, end: 16 },
		]);
	});

	it("leaves out a test.skip( that skips at run time, inside a helper: its first argument is a condition, not a title (#546 retro)", () => {
		const spec = [
			"function gate(missing: boolean): void {", // 1
			"	test.skip(", // 2
			"		missing,", // 3
			'		"the prerequisite is outstanding",', // 4
			"	);", // 5
			'	test.skip(missing, "outstanding");', // 6
			"}", // 7
			"", // 8
			'test("a case", async () => {', // 9
			"	gate(false);", // 10
			"});", // 11
			"", // 12
			"test(", // 13
			'	"a case whose title wraps",', // 14
			"	async () => {", // 15
			"		gate(false);", // 16
			"	},", // 17
			");", // 18
			"", // 19
			'test.describe("a group", () => {', // 20
			'	test("a case in the group", async () => {', // 21
			"		gate(false);", // 22
			"	});", // 23
			"});", // 24
		].join("\n");
		assert.deepEqual(testSpans(spec), [
			{ line: 9, end: 11 },
			{ line: 13, end: 18 },
			{ line: 21, end: 23 },
		]);
	});
});

describe("changedTests", () => {
	const specs = [{ path: "tests/browser/a.spec.ts", text: SPEC }];

	it("names each case a hunk falls in once, by file:line, and the lines outside every case", () => {
		const result = changedTests(
			[
				{ path: "tests/browser/a.spec.ts", from: 4, to: 4 },
				{ path: "tests/browser/a.spec.ts", from: 13, to: 13 },
				{ path: "tests/browser/a.spec.ts", from: 12, to: 12 },
				{ path: "tests/browser/a.spec.ts", from: 8, to: 8 },
			],
			specs,
		);
		assert.deepEqual(result, {
			tests: ["tests/browser/a.spec.ts:3", "tests/browser/a.spec.ts:12"],
			outside: [],
			others: [],
		});
	});

	it("brings in the cases that call a changed top-level function, and none for an import, comment or blank line", () => {
		const text = [
			"import {", // 1
			"\ttest,", // 2
			'} from "./public.helpers";', // 3
			"", // 4
			"// a note", // 5
			"const unused = () => 2;", // 6
			"function helper() {", // 7
			"\treturn 1;", // 8
			"}", // 9
			'test("calls it", async () => {', // 10
			"\texpect(helper()).toBe(1);", // 11
			"});", // 12
			'test("does not", async () => {});', // 13
		].join("\n");
		const result = changedTests(
			[
				{ path: "tests/browser/b.spec.ts", from: 2, to: 5 },
				{ path: "tests/browser/b.spec.ts", from: 8, to: 8 },
				{ path: "tests/browser/b.spec.ts", from: 6, to: 6 },
			],
			[{ path: "tests/browser/b.spec.ts", text }],
		);
		assert.deepEqual(result, {
			tests: ["tests/browser/b.spec.ts:10"],
			outside: ["tests/browser/b.spec.ts:6"],
			others: [],
		});
	});

	it("names a hunk that spans two cases in both (its helper's lines bring in the caller; the describe's line is outside), and a changed file that is neither a suite nor a helper apart", () => {
		const result = changedTests(
			[
				{ path: "tests/browser/a.spec.ts", from: 5, to: 12 },
				{ path: "tests/browser/near-timeout-reporter.ts", from: 40, to: 41 },
			],
			specs,
		);
		assert.deepEqual(result, {
			tests: ["tests/browser/a.spec.ts:3", "tests/browser/a.spec.ts:12"],
			outside: ["tests/browser/a.spec.ts:11"],
			others: ["tests/browser/near-timeout-reporter.ts"],
		});
	});

	describe("a changed helper (#385 retro)", () => {
		const HELPERS = "tests/browser/public.helpers.ts";
		const helpers = [
			"export interface Reading {", // 1
			"\topacity: number;", // 2
			"}", // 3
			"", // 4
			"export const SHOWN = 1;", // 5
			"", // 6
			"export async function read(", // 7
			"\tpart: Locator,", // 8
			"): Promise<Reading> {", // 9
			"\treturn { opacity: SHOWN };", // 10
			"}", // 11
			"", // 12
			"export async function expectList(page: Page) {", // 13
			"\tawait read(page.locator('li'));", // 14
			"}", // 15
			"", // 16
			"export function testList(path: string): void {", // 17
			'\ttest("the list moves", async ({ page }) => {', // 18
			"\t\tawait expectList(page);", // 19
			"\t});", // 20
			"", // 21
			'\ttest("the list stands", async () => {});', // 22
			"}", // 23
			"", // 24
			"export function testPage(path: string): void {", // 25
			"\ttestList(path);", // 26
			"}", // 27
			"", // 28
			"export function unused(): void {", // 29
			"\treturn;", // 30
			"}", // 31
		].join("\n");
		const reads = [
			'import { read, testList } from "./public.helpers";', // 1
			"", // 2
			'test("reads", async ({ page }) => {', // 3
			"\tawait read(page.locator('p'));", // 4
			"});", // 5
			"", // 6
			'test("does not", async () => {});', // 7
			"", // 8
			'testList("/news");', // 9
		].join("\n");
		const page = 'import { testPage } from "./public.helpers";\n\ntestPage("/documents");';
		const prepares = [
			"test.beforeAll(async () => {", // 1
			"\tawait expectList(shared);", // 2
			"});", // 3
			"", // 4
			'test("after it", async () => {});', // 5
		].join("\n");
		const shadows = [
			"function read() {", // 1
			"\treturn 2;", // 2
			"}", // 3
			'test("its own read", async () => {', // 4
			"\tread();", // 5
			"});", // 6
		].join("\n");
		const files = [
			{ path: HELPERS, text: helpers },
			{ path: "tests/browser/reads.spec.ts", text: reads },
			{ path: "tests/browser/page.spec.ts", text: page },
			{ path: "tests/browser/shadows.spec.ts", text: shadows },
		];
		const at = (line: number) => [{ path: HELPERS, from: line, to: line }];

		it("brings in the cases that reach it through other helpers, a case a helper declares with the line of each suite that calls for it, and no case of a suite with a function of that name", () => {
			const expected = {
				tests: [
					"tests/browser/page.spec.ts:3",
					`${HELPERS}:18`,
					"tests/browser/reads.spec.ts:3",
					"tests/browser/reads.spec.ts:9",
				],
				outside: [],
				others: [],
			};
			assert.deepEqual(changedTests(at(10), files), expected);
			assert.deepEqual(changedTests(at(5), files), expected, "through a constant");
		});

		it("brings in one case a helper declares when the change is in that case, and all of them when it is beside them", () => {
			const calls = ["tests/browser/page.spec.ts:3"];
			assert.deepEqual(changedTests(at(22), files).tests, [
				...calls,
				`${HELPERS}:22`,
				"tests/browser/reads.spec.ts:9",
			]);
			assert.deepEqual(changedTests(at(17), files).tests, [
				...calls,
				`${HELPERS}:18`,
				`${HELPERS}:22`,
				"tests/browser/reads.spec.ts:9",
			]);
		});

		it("follows code taken away from under a comment in a helper, and no reworded comment", () => {
			const commented = helpers.replace(
				"\treturn { opacity",
				"\t// what it read\n\treturn { opacity",
			);
			const under = [{ path: HELPERS, text: commented }, ...files.slice(1)];
			assert.deepEqual(changedTests(at(10), under).tests, []);
			const removed = at(10).map((hunk) => ({ ...hunk, removes: true as const }));
			assert.ok(changedTests(removed, under).tests.includes("tests/browser/reads.spec.ts:3"));
		});

		it("brings in the whole suite that reaches it outside every case, such as in a hook", () => {
			const { tests } = changedTests(at(14), [
				...files,
				{ path: "tests/browser/prepares.spec.ts", text: prepares },
			]);
			assert.ok(tests.includes("tests/browser/prepares.spec.ts"), tests.join(" "));
		});

		it("brings in nothing for a type, and names a function no case reaches", () => {
			assert.deepEqual(changedTests(at(2), files), { tests: [], outside: [], others: [] });
			assert.deepEqual(changedTests(at(30), files), {
				tests: [],
				outside: [`${HELPERS}:30`],
				others: [],
			});
		});
	});
});
