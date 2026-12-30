// The rules of scripts/style-mutants.ts (#697 retro): its list, the copy of the suite that holds a
// wrong style, and what counts as caught.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
	grepFor,
	parseStyleMutants,
	styleCopy,
	styleTally,
	styleVerdict,
} from "../../scripts/mutants/style-plan.ts";

const SUITE = { path: "tests/browser/public-homepage.spec.ts", text: 'test("a card", …);\n' };

describe("the wrong styles of a browser suite", () => {
	it("reads a list of names, each with a case and its css", () => {
		assert.deepEqual(parseStyleMutants('{"flat": {"case": "a card", "css": "a {}"}}'), [
			{ name: "flat", case: "a card", css: "a {}" },
		]);
	});

	it("refuses a list without a wrong style, a name that makes no file name, and an entry without its case or its css", () => {
		for (const [json, error] of [
			["{", "the list is not JSON"],
			["{}", "the list names no wrong style"],
			[
				'{"../up": {"case": "a", "css": "b"}}',
				'"../up" is not a name of small letters, digits and hyphens',
			],
			['{"one": {"css": "b"}}', '"one" is not a case and its css'],
			['{"one": {"case": "a", "css": " "}}', '"one" is not a case and its css'],
			['{"one": null}', '"one" is not a case and its css'],
		] as const) {
			assert.deepEqual(parseStyleMutants(json), { error }, json);
		}
	});

	it("asks for each case once, by its words as written", () => {
		const grep = grepFor(["the page (as it is)", "a card", "a card"]);
		assert.equal(grep, "the page \\(as it is\\)|a card");
		assert.match("chromium the page (as it is) is whole", new RegExp(grep));
	});

	it("puts the style into the suite's copy beside it, and nothing into the unchanged one", () => {
		const copy = styleCopy(SUITE, "flat", 'a[href="/"] { color: red }');
		assert.equal(copy.path, "tests/browser/mut-flat.spec.ts");
		assert.ok(copy.text.startsWith(SUITE.text));
		assert.ok(copy.text.includes(JSON.stringify('a[href="/"] { color: red }')));
		assert.ok(copy.text.includes("playwright.chromium.launch"), "a browser the case opens itself");
		assert.deepEqual(styleCopy(SUITE, "none"), {
			path: "tests/browser/mut-none.spec.ts",
			text: SUITE.text,
		});
	});

	it("counts a failed case as caught, with its message, and a run without one as not", () => {
		const failed = [
			"  1) [chromium] › tests/browser/mut-flat.spec.ts:4:1 › a card ───",
			"",
			"    Error: the card's edge",
			"",
			"  1 failed",
			"    [chromium] › tests/browser/mut-flat.spec.ts:4:1 › a card ───",
		].join("\n");
		for (const [name, run, line, wanted] of [
			["none", { status: 0, output: "" }, "none: passes", true],
			["none", { status: 1, output: failed }, "none: FAILS, before any wrong style", false],
			["flat", { status: 0, output: "  1 passed (2s)" }, "flat: PASSES", false],
			["flat", { status: 1, output: failed }, "flat: caught, Error: the card's edge", true],
			[
				"flat",
				{ status: 1, output: "Error: No tests found.\n" },
				"flat: DID NOT RUN, Error: No tests found.",
				false,
			],
			["flat", { status: null, output: "" }, "flat: DID NOT RUN, exit null", false],
		] as const) {
			assert.deepEqual(styleVerdict(name, run), { line, wanted }, line);
		}
	});

	it("ends with how many styles were tried, caught, passed and did not run (#705 retro)", () => {
		assert.equal(
			styleTally([
				"flat: caught, Error: a style that PASSES",
				"low: PASSES",
				"wide: caught, no message",
				"lost: DID NOT RUN, exit null",
			]),
			"4 wrong styles: 2 caught, 1 PASSES, 1 DID NOT RUN",
		);
	});
});
