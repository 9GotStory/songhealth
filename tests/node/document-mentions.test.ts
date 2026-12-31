// What scripts/document-mentions.ts prints (#710 retro): scripts/document-mentions/plan.ts, each
// place a document names a word, with the words around it whatever the line's length.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { describe, it } from "node:test";

import { mentions } from "../../scripts/document-mentions/plan.ts";

const filler = (words: number) => "filler ".repeat(words);
const DOCUMENT = [
	"# Design",
	"## 7. Components",
	"### 7.1 Families",
	`| Posts | ${filler(200)}\`PostHeader\` heads a MOIT's page ${filler(200)}|`,
	"The card lies on a Health",
	"  Report's page, a health-report's row.",
	"## 13. History",
	"PostHeader was new.",
].join("\n");

describe("the places a document names a word", () => {
	it("shows the words around a hit far inside a long line, and not the line", () => {
		const [hit, ...more] = mentions(DOCUMENT, ["PostHeader"], { before: "## 13." });
		assert.deepEqual(more, []);
		assert.equal(hit.line, 4);
		assert.equal(hit.section, "7.1 Families");
		assert.match(hit.words, /^….*`PostHeader` heads a MOIT's page.*…$/);
		assert.ok(hit.words.length < 300, `${hit.words.length} characters`);
	});

	it("finds a name that wraps between its words or has a hyphen, in any case, on one line", () => {
		const hits = mentions(DOCUMENT, ["Health Report"], {});
		assert.equal(hits.length, 1, "two places so near are one excerpt");
		assert.equal(hits[0].line, 5);
		assert.match(hits[0].words, /a Health Report's page, a health-report's row\./);
	});

	it("reads the whole document without `before`, and takes a word's signs as they are", () => {
		assert.deepEqual(
			mentions(DOCUMENT, ["PostHeader"], {}).map(({ line, section }) => [line, section]),
			[
				[4, "7.1 Families"],
				[8, "13. History"],
			],
		);
		assert.deepEqual(mentions("a xb c", ["x.b"], {}), []);
	});

	it("refuses a `before` the document does not hold", () => {
		assert.throws(() => mentions(DOCUMENT, ["a"], { before: "## 99." }), /no heading "## 99\."/);
	});
});

describe("the command", () => {
	const run = (...args: string[]) =>
		spawnSync(
			process.execPath,
			[join(import.meta.dirname, "../../scripts/document-mentions.ts"), ...args],
			{ encoding: "utf8" },
		);

	it("prints each place and how many there are for each word, one without any too", () => {
		const { status, stdout } = run("docs/design/DESIGN.md", "RequirementCard", "NoSuchPart");
		assert.equal(status, 0);
		assert.match(stdout, /^\d+ {2}§[^\n]+\n {2}[^\n]*RequirementCard/m);
		assert.match(stdout, /^RequirementCard: \d+\nNoSuchPart: 0\n$/m);
	});

	it("stops without a word", () => {
		const { status, stderr } = run("docs/design/DESIGN.md");
		assert.equal(status, 2);
		assert.match(stderr, /^usage: /);
	});
});
