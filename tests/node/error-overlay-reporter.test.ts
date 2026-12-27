// What a failed browser test's page snapshot says of the error overlay over it (#693 retro):
// tests/browser/error-overlay-reporter.ts prints it. The snapshot is one Playwright 1.63.0 wrote of
// Astro 7.4.14's overlay on the development runtime.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { overlayMessage } from "../browser/error-overlay-reporter.ts";

const PAGE = ["```yaml", "- main:", '  - heading "ข่าวประชาสัมพันธ์" [level=1] [ref=e12]'];
const TITLE = [
	"    - banner [ref=e144]:",
	"      - generic [ref=e145]:",
	'        - heading "Error" [level=2] [ref=e146]',
	'        - heading "An error occurred." [level=1] [ref=e147]',
];
const STACK = [
	"    - generic [ref=e164]:",
	"      - generic [ref=e165]:",
	'        - heading "pg-pool/index.js:45:11" [level=2] [ref=e166]',
	"      - code [ref=e174]: throw new Error('Release called')",
	"```",
];

describe("the error overlay in a page snapshot", () => {
	it("gives its message and its hint, and nothing of the code around the error", () => {
		const said = [
			"    - generic [ref=e153]:",
			'      - generic [ref=e154]: "probe: timeout exceeded when trying to connect"',
			"      - generic [ref=e159]: a hint",
		];
		assert.equal(
			overlayMessage([...PAGE, ...TITLE, ...said, ...STACK].join("\n")),
			'"probe: timeout exceeded when trying to connect" | a hint',
		);
	});

	it("says so where the overlay holds no message", () => {
		assert.equal(overlayMessage([...PAGE, ...TITLE, ...STACK].join("\n")), "no message");
	});

	it("finds none on a page without the overlay", () => {
		assert.equal(overlayMessage([...PAGE, "```"].join("\n")), undefined);
	});
});
