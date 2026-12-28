// A measured contrast ratio in a comment (#699 retro).
//
// CODING_STANDARDS "Comments": a measured figure lives in docs/design/DESIGN.md, and a comment
// cites its section, so a new measure is one edit. #699 put two readings beside a colour of
// src/styles/global.css, and only the review caught them. No file under src/ holds a ratio with
// decimals but 4.5:1, the least that WCAG 2.2 SC 1.4.3 asks of small text, which is a rule and not
// a reading.

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { it } from "node:test";

import { codeFiles } from "../../scripts/wrap-comments.ts";

it("keeps measured contrast ratios out of src/, for DESIGN.md §3.2 to hold", async () => {
	const files = codeFiles().filter((file) => file.startsWith("src/"));
	assert.ok(files.includes("src/styles/global.css"), "the stylesheet is read");
	const readings: string[] = [];
	for (const file of files) {
		const lines = (await readFile(new URL(`../../${file}`, import.meta.url), "utf8")).split("\n");
		for (const [index, line] of lines.entries()) {
			for (const [ratio] of line.matchAll(/\b\d+\.\d+:1\b/g)) {
				if (ratio !== "4.5:1") readings.push(`${file}:${index + 1} ${ratio}`);
			}
		}
	}
	assert.deepEqual(readings, [], "measured contrast ratios; cite DESIGN.md §3.2 instead");
});
