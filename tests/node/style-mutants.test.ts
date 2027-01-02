// The rules of scripts/style-mutants.ts (#697 retro): its list, the copy of the suite that holds a
// wrong style, and what counts as caught.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { runInNewContext } from "node:vm";

import {
	grepFor,
	parseStyleMutants,
	rowsWithoutStyle,
	styleCopy,
	styleTally,
	styleVerdict,
	TOOK_EFFECT,
	unknownCases,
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

	it("names the rows of a ticket's table no wrong style is for (#716 retro)", () => {
		const text = `# A table\n\n| # | clause | source |\n| --- | --- | --- |\n| 2 | The number | T |\n| 9 | ${"ก".repeat(91)} | T |\n| 29 | They stand 7 % in | T |\n`;
		const rows = (names: string[]) => rowsWithoutStyle({ name: "404", text }, names);
		const long = `9 ${"ก".repeat(90)}…`;
		assert.deepEqual(rows([]), ["2 The number", long, "29 They stand 7 % in"]);
		assert.deepEqual(rows(["29-low", "404-9-size"]), ["2 The number"]);
		assert.deepEqual(rows(["500-2-size", "404-2"]), ["2 The number", long, "29 They stand 7 % in"]);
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
		assert.ok(copy.text.includes(JSON.stringify(TOOK_EFFECT)), "says when the style took effect");
		assert.deepEqual(styleCopy(SUITE, "none"), {
			path: "tests/browser/mut-none.spec.ts",
			text: SUITE.text,
		});
	});

	// Playwright gives every test of a worker the same `playwright`.
	it("puts the style once into each page of a browser a case launches, in a second case too (#711 retro)", async () => {
		const hooks: ((fixtures: object) => Promise<void>)[] = [];
		const added = styleCopy(SUITE, "flat", "a {}").text.slice(SUITE.text.length);
		const beforeEach = (hook: (typeof hooks)[number]) => hooks.push(hook);
		runInNewContext(added, { test: { beforeEach } });
		const newPage = () => {
			let exposed = 0;
			return {
				exposeFunction: () => (exposed += 1),
				addInitScript: () => {},
				times: () => exposed,
			};
		};
		const playwright = {
			chromium: {
				launch: () => Promise.resolve({ newPage: () => Promise.resolve(newPage()) }),
			},
		};
		for (const name of ["the first case", "the second case"]) {
			for (const hook of hooks) await hook({ page: newPage(), playwright });
			const page = await (await playwright.chromium.launch()).newPage();
			assert.equal(page.times(), 1, name);
		}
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
			[
				"flat",
				{ status: 0, output: `${TOOK_EFFECT}\n  1 passed (2s)` },
				"flat: PASSES, though it changed the page: no check of the case reads it",
				false,
			],
			[
				"flat",
				{ status: 0, output: "  1 passed (2s)" },
				"flat: PASSES, and changed nothing as its pages opened: read its selector and its value",
				false,
			],
			["flat", { status: 1, output: failed }, "flat: caught, Error: the card's edge", true],
			[
				"flat",
				{ status: 1, output: "Error: No tests found.\n" },
				"flat: DID NOT RUN, Error: No tests found.",
				false,
			],
			["flat", { status: null, output: "" }, "flat: DID NOT RUN, exit null", false],
			[
				"flat",
				{
					status: 1,
					output: failed.replace(
						"the card's edge",
						'page.exposeFunction: Function "wrongStyleTookEffect" has been already registered',
					),
				},
				'flat: DID NOT RUN, Error: page.exposeFunction: Function "wrongStyleTookEffect" has been already registered',
				false,
			],
		] as const) {
			assert.deepEqual(styleVerdict(name, run), { line, wanted }, line);
		}
	});

	// #707 retro: 55 of 56 caught styles read "expect(received).toEqual(expected) // deep equality".
	it("names the first value that differs, under the names it stands in", () => {
		const caught = (...lines: string[]) =>
			styleVerdict("flat", {
				status: 1,
				output: [
					"  1) [chromium] › tests/browser/mut-flat.spec.ts:4:1 › a card ───",
					"",
					...lines.map((line) => (line ? `    ${line}` : "")),
					"",
					"  1 failed",
				].join("\n"),
			}).line;
		const equal = ["Error: expect(received).toEqual(expected) // deep equality", ""];
		for (const [lines, says] of [
			[
				[
					...equal,
					"- Expected  - 2",
					"+ Received  + 2",
					"",
					"@@ -1,24 +1,24 @@",
					"  Object {",
					'    "768": Object {',
					'      "chips": Array [],',
					"    },",
					'    "1023": Object {',
					'      "form": Object {',
					'-       "aligned": true,',
					'+       "aligned": false,',
					'        "card": "none",',
					'-       "centred": true,',
				],
				'1023 › form: - "aligned": true + "aligned": false',
			],
			[
				[
					...equal,
					"- Expected  - 2",
					"+ Received  + 2",
					"",
					'    "rooms": Array [',
					"-     20,",
					"-     41,",
					"+     80,",
					"+     80,",
				],
				"rooms: - 20 + 80",
			],
			[
				[...equal, "- Expected  - 0", "+ Received  + 1", "", "  Set {", "    false,", "+   true,"],
				"+ true",
			],
			[
				[
					...equal,
					"- Expected  - 1",
					"+ Received  + 2",
					"",
					"- Array []",
					"+ Array [",
					'+   "h2",',
				],
				'- Array [] + Array [ "h2"',
			],
			[
				[
					"Error: expect(locator).toHaveCSS(expected) failed",
					"",
					"Locator:  getByRole('article')",
					'Expected: "0px"',
					'Received: "8px"',
				],
				'Expected: "0px" Received: "8px"',
			],
		] as const) {
			assert.equal(caught(...lines), `flat: caught, ${lines[0]}, ${says}`);
		}
		const long = caught(
			...equal,
			"- Expected  - 1",
			"+ Received  + 0",
			"",
			`- "${"ก".repeat(500)}"`,
		);
		assert.ok(long.length < 200, "a long text is cut");
	});

	it("names the cases no title holds, before the first run (#707 retro)", () => {
		const list = [
			"Listing tests:",
			"  [chromium] › public-homepage.spec.ts:4:1 › the page (as it is)",
			"  [chromium] › public-homepage.spec.ts:9:2 › without JavaScript › a card shows whole",
			"Total: 2 tests in 1 file",
		].join("\n");
		const cases = [
			"(as it is)",
			"a card shows",
			"JavaScript a card",
			"a card.s edge",
			"a card.s edge",
		];
		assert.deepEqual(unknownCases(list, cases), ["a card.s edge"]);
	});

	it("ends with how many styles were tried, caught, passed and did not run (#705 retro)", () => {
		assert.equal(
			styleTally([
				"flat: caught, Error: a style that PASSES",
				"low: PASSES, and changed nothing: x",
				"wide: caught, no message",
				"lost: DID NOT RUN, exit null",
			]),
			"4 wrong styles: 2 caught, 1 PASSES, 1 DID NOT RUN",
		);
	});
});
